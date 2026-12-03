#!/usr/bin/env node
/* check_posts.js — проверяет, живы ли посты Telegram, на которые ссылаются товары.
 * Без зависимостей (Node 18+, встроенный fetch), без авторизации в Telegram.
 * Запрашивает https://t.me/<канал>/<номер>?embed=1 и разбирает HTML:
 *   «Post not found»                              → пост удалён            (нет)
 *   «Channel with username … not found»           → канала нет             (нет)
 *   есть <div class="tgme_widget_message" data-post="канал/номер"> без блока ошибки → пост на месте (да)
 *   429/5xx/сеть/непонятный HTML                  → не проверено (прошлый статус не затираем)
 * Паузы 2–4 с со случайным разбросом между запросами, честный User-Agent, один запрос на уникальный пост.
 *
 *   node scripts/check_posts.js                       # товары из data/catalog.json → data/post_status.csv
 *   node scripts/check_posts.js --write-catalog       # заодно обновить post_alive прямо в data/catalog.json
 *   node scripts/check_posts.js --csv products.csv    # посты из CSV (колонка tg_post)
 *   node scripts/check_posts.js --include-demo --dry-run --report r.json   # проверить демо-ссылки, ничего не записывая
 * Результат data/post_status.csv подмешивается в каталог при следующей сборке (scripts/build_catalog.js)
 * и его можно вставить в таблицу: колонки tg_post, post_alive, post_checked_at. */
'use strict';
const fs = require('fs');
const path = require('path');
const Core = require('../js/core.js');
const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d; };
const flag = (n) => args.includes(n);
if (flag('--help') || flag('-h')) { console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].replace(/^\/\*|^ \* ?/gm, '')); process.exit(0); }

const UA = 'SupplierAggregatorPostCheck/1.0 (polite link checker; no login; contact: see site owner)';
const MIN = Math.max(1500, +opt('--min-delay', 2000)), MAX = Math.max(MIN, +opt('--max-delay', 4000));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const today = new Date().toISOString().slice(0, 10);

/** Разбор HTML embed-страницы. Экспортируется для тестов. */
function classify(html, ch, id) {
  const err = html.match(/<div class="tgme_widget_message_error"[^>]*>([\s\S]*?)<\/div>/);
  if (err) {
    const txt = err[1].replace(/<[^>]+>/g, '').trim();
    if (/post not found/i.test(txt)) return { alive: 'нет', reason: 'post_not_found' };
    if (/channel with username/i.test(txt) || /not found/i.test(txt)) return { alive: 'нет', reason: 'channel_not_found' };
    return { alive: null, reason: 'unknown_error:' + txt.slice(0, 60) };
  }
  const re = new RegExp('data-post="' + ch.replace(/[^\w]/g, '\\$&') + '/' + id + '"', 'i');
  if (re.test(html) && /tgme_widget_message_bubble/.test(html)) return { alive: 'да', reason: 'ok' };
  return { alive: null, reason: 'unexpected_html' };
}

async function check(ch, id) {
  const url = `https://t.me/${ch}/${id}?embed=1`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept': 'text/html' }, redirect: 'follow', signal: AbortSignal.timeout(12000) });
      if (res.status === 429) {
        const wait = Math.min(60, +res.headers.get('retry-after') || 15 * attempt);
        console.log(`    429 — ждём ${wait} с`); await sleep(wait * 1000); continue;
      }
      if (!res.ok) return { alive: null, reason: 'http_' + res.status };
      return classify(await res.text(), ch, id);
    } catch (e) { if (attempt === 3) return { alive: null, reason: 'network:' + (e.name || e.message) }; await sleep(3000 * attempt); }
  }
  return { alive: null, reason: 'rate_limited' };
}

(async () => {
  // 1. какие посты проверять
  let posts = new Map();   // key -> {key, ch, id, demo, count}
  const csvPath = opt('--csv');
  const addPost = (raw, demo) => {
    const pp = Core.parseTgPost(raw); if (!pp) return;
    if (pp.priv) return;   // приватные t.me/c/… проверить без входа нельзя
    const cur = posts.get(pp.key) || { key: pp.key, ch: pp.channel, id: pp.id, demo: true, count: 0 };
    cur.count++; if (!demo) cur.demo = false; posts.set(pp.key, cur);
  };
  let catalog = null, catPath = path.resolve(opt('--catalog', path.join(ROOT, 'data/catalog.json')));
  if (csvPath) Core.parseCSV(fs.readFileSync(csvPath, 'utf8')).records.forEach((r) => addPost(r.tg_post, Core.truthy(r.is_demo || '')));
  else { catalog = JSON.parse(fs.readFileSync(catPath, 'utf8')); (catalog.products || []).forEach((p) => p.post && addPost('t.me/' + p.post, !!p.demo)); }
  let list = [...posts.values()].filter((p) => flag('--include-demo') || !p.demo);
  const skippedDemo = posts.size - list.length;
  if (opt('--limit')) list = list.slice(0, +opt('--limit'));
  console.log(`Уникальных постов к проверке: ${list.length}` + (skippedDemo ? ` (демо-посты пропущены: ${skippedDemo}; добавьте --include-demo, чтобы проверить и их)` : ''));
  if (!list.length) return;
  console.log(`Паузы ${MIN / 1000}–${MAX / 1000} с между запросами, ориентировочно ${Math.round(list.length * (MIN + MAX) / 2000)} с.`);

  // 2. проверка
  const results = [];
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    const r = await check(p.ch, p.id);
    results.push({ key: p.key, alive: r.alive, reason: r.reason, demo: p.demo });
    console.log(`  [${i + 1}/${list.length}] t.me/${p.key} → ${r.alive || 'не проверено'} (${r.reason})`);
    if (i < list.length - 1) await sleep(MIN + Math.random() * (MAX - MIN));
  }
  const sum = results.reduce((a, r) => { const k = r.alive || 'не проверено'; a[k] = (a[k] || 0) + 1; return a; }, {});
  console.log('Итого:', JSON.stringify(sum));
  if (opt('--report')) fs.writeFileSync(opt('--report'), JSON.stringify({ checked_at: new Date().toISOString(), summary: sum, results }, null, 2));
  if (flag('--dry-run')) { console.log('--dry-run: файлы данных не изменены.'); return; }

  // 3. запись: data/post_status.csv (старые строки сохраняем, обновляем проверенные)
  const outPath = path.resolve(opt('--out', path.join(ROOT, 'data/post_status.csv')));
  const prev = new Map();
  if (fs.existsSync(outPath)) Core.parseCSV(fs.readFileSync(outPath, 'utf8')).records.forEach((r) => { const pp = Core.parseTgPost(r.tg_post); if (pp) prev.set(pp.key, r); });
  results.filter((r) => r.alive).forEach((r) => prev.set(r.key, { tg_post: 't.me/' + r.key, post_alive: r.alive, post_checked_at: today, reason: r.reason }));
  const q = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
  const cols = ['tg_post', 'post_alive', 'post_checked_at', 'reason'];
  fs.writeFileSync(outPath, [cols.join(',')].concat([...prev.values()].map((r) => cols.map((c) => q(r[c])).join(','))).join('\n') + '\n');
  console.log('Записано:', path.relative(process.cwd(), outPath));

  // 4. (по желанию) прямо в catalog.json
  if (flag('--write-catalog') && catalog) {
    const m = new Map(results.filter((r) => r.alive).map((r) => [r.key, r]));
    let n = 0;
    catalog.products.forEach((p) => { const r = p.post && m.get(p.post); if (r && !(p.demo && !flag('--include-demo'))) { p.alive = r.alive; p.checked = today; n++; } });
    fs.writeFileSync(catPath, JSON.stringify(catalog));
    console.log(`catalog.json обновлён: ${n} товаров`);
  }
})();
module.exports = { classify };
