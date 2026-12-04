#!/usr/bin/env node
/* Обогащает data/feed.json после сборки:
 *  - contact: @username для «Написать» (из текста поста; никогда не t.me/+номер);
 *  - dhash фото (кэш data/photo_hashes.json) и склейка одинаковых товаров разных поставщиков (grp);
 *  - история цен по товару и поставщику (data/price_history.json), prevPrice / priceHist на карточке.
 * Детерминирован: повторный запуск на тех же данных ничего не меняет.
 *   node scripts/enrich_feed.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const FEED_PATH = path.join(ROOT, 'data/feed.json');
const HASH_PATH = path.join(ROOT, 'data/photo_hashes.json');
const HIST_PATH = path.join(ROOT, 'data/price_history.json');
const HASH_PY = path.join(ROOT, 'scripts/photo_hash.py');

const HAMMING_MAX = 6;          // одинаковое фото после пересжатия
const TITLE_JACCARD = 0.8;      // одинаковое название
const HIST_KEEP_DAYS = 120;
const HIST_MAX_POINTS = 30;

const SKIP_USERS = new Set(['joinchat', 's', 'share', 'addstickers', 'addemoji', 'iv', 'proxy', 'socks', 'c', 'boost', 'addlist', 'contact']);
const STOP = new Set(('цена цены опт оптом розница штучно размер размеры размерный ряд руб рублей шт штук пар новинка новинки ' +
  'качество люкс хит сезона наличии наличие заказ заказа доставка для под без или как это наш наша наши новый новая новые ' +
  'фото видео цвет цвета модель товар товара женская женские женский мужская мужские мужской детская детские детский').split(/\s+/));

function loadJson(p, fb) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return fb; } }
function writeIfChanged(p, obj) {
  const next = JSON.stringify(obj, null, 2) + '\n';
  const prev = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
  if (prev === next) return false;
  fs.writeFileSync(p, next);
  return true;
}

/** Контакт для «Написать»: первый @username / t.me/username в тексте, не сам канал. Телефонные t.me/+… игнорируем. */
function extractContact(text, channel) {
  const t = String(text || '');
  const ch = String(channel || '').toLowerCase();
  const re = /(?:^|[^\w@/.+])@([A-Za-z][A-Za-z0-9_]{3,31})(?![\w@.])|(?:https?:\/\/)?(?:t|telegram)\.me\/([A-Za-z][A-Za-z0-9_]{3,31})(?![\w/+])/g;
  let m;
  while ((m = re.exec(t))) {
    const u = m[1] || m[2];
    if (!u) continue;
    const l = u.toLowerCase();
    if (l === ch || SKIP_USERS.has(l) || /bot$/.test(l)) continue;
    return u;
  }
  return '';
}

function hamming(a, b) {
  if (!a || !b || a.length !== b.length) return 64;
  let d = 0;
  for (let i = 0; i < a.length; i += 8) {
    let x = (parseInt(a.slice(i, i + 8), 16) ^ parseInt(b.slice(i, i + 8), 16)) >>> 0;
    while (x) { d += x & 1; x >>>= 1; }
  }
  return d;
}
function popcount(h) { return hamming(h, '0000000000000000'); }
/** Почти однотонные картинки (пустой фон) дают «одинаковый» хэш — их не склеиваем. */
function usableHash(h) { if (!/^[0-9a-f]{16}$/.test(h || '')) return false; const p = popcount(h); return p >= 10 && p <= 54; }

function titleTokens(title) {
  const s = String(title || '');
  if (/ · /.test(s)) return [];                         // запасной заголовок «Категория · поставщик» — не товар
  const toks = s.toLowerCase().replace(/ё/g, 'е').split(/[^a-zа-я]+/).filter((w) => w.length >= 3 && !STOP.has(w));
  return Array.from(new Set(toks));
}
function jaccard(a, b) {
  if (!a.length || !b.length) return 0;
  const sa = new Set(a); let inter = 0;
  for (const x of b) if (sa.has(x)) inter++;
  return inter / (sa.size + b.length - inter);
}

/** Склейка: одинаковое фото (dHash) или одинаковое название в той же категории. Группы — только если ≥ 2 разных поставщика. */
function groupItems(items) {
  const parent = items.map((_, i) => i);
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const union = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[Math.max(a, b)] = Math.min(a, b); };
  const toks = items.map((it) => titleTokens(it.title));
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j];
      if (a.supplierId === b.supplierId) continue;
      const sameFoto = usableHash(a.dhash) && usableHash(b.dhash) && hamming(a.dhash, b.dhash) <= HAMMING_MAX;
      const sameName = !sameFoto && a.category === b.category && toks[i].length >= 3 && toks[j].length >= 3 && jaccard(toks[i], toks[j]) >= TITLE_JACCARD;
      if (sameFoto || sameName) union(i, j);
    }
  }
  const groups = new Map();
  items.forEach((it, i) => { const r = find(i); (groups.get(r) || groups.set(r, []).get(r)).push(it); });
  let n = 0;
  for (const list of groups.values()) {
    const sups = new Set(list.map((x) => x.supplierId));
    if (sups.size < 2) { list.forEach((x) => { delete x.grp; }); continue; }
    const key = list.map((x) => x.id).sort()[0];
    list.forEach((x) => { x.grp = key; });
    n++;
  }
  return n;
}

/** Ключ товара у поставщика: фото + название. Только фото нельзя — многие ставят один баннер магазина на разные товары. */
function productKey(it) {
  const t = titleTokens(it.title).slice(0, 4).sort().join(' ');
  if (usableHash(it.dhash)) return 'h:' + it.dhash + (t ? '|' + t : '');
  return titleTokens(it.title).length >= 2 ? 't:' + titleTokens(it.title).slice().sort().join(' ') : '';
}

/** Пополняет историю цен. Идемпотентно: пост с тем же id второй раз не добавляется; подряд одинаковые цены сжимаются. */
function updateHistory(hist, items, nowMs) {
  hist = hist && hist.series ? hist : { version: 1, series: {} };
  const sorted = items.filter((it) => it.priceMin != null && productKey(it)).sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  // похожий товар того же поставщика с другим фото: ключ по первому встреченному хэшу в пределах названия
  for (const it of sorted) {
    const key = it.supplierId + '|' + productKey(it);
    const s = hist.series[key] || (hist.series[key] = []);
    if (s.some((p) => p.id === it.id)) continue;
    s.push({ d: it.date, p: it.priceMin, id: it.id });
    s.sort((a, b) => Date.parse(a.d) - Date.parse(b.d));
    // сжать подряд одинаковые цены (оставляем первую точку с этой ценой и id последнего поста)
    const out = [];
    for (const p of s) {
      const last = out[out.length - 1];
      if (last && last.p === p.p) { (last.ids = last.ids || []).indexOf(p.id) < 0 && p.id !== last.id && last.ids.push(p.id); continue; }
      out.push(p);
    }
    hist.series[key] = out.slice(-HIST_MAX_POINTS);
  }
  const cut = nowMs - HIST_KEEP_DAYS * 86400000;
  for (const k of Object.keys(hist.series)) {
    const s = hist.series[k];
    if (!s.length || Date.parse(s[s.length - 1].d) < cut) delete hist.series[k];
  }
  // стабильный порядок ключей
  const ordered = {};
  Object.keys(hist.series).sort().forEach((k) => { ordered[k] = hist.series[k]; });
  hist.series = ordered;
  return hist;
}

/** Разные цены с разницей меньше 6 ч — это разные товары с одним фото/подписью (альбом), а не изменение цены. */
const MIN_CHANGE_GAP_MS = 6 * 3600000;
function reliableSeries(s) {
  for (let i = 1; i < s.length; i++) if (Date.parse(s[i].d) - Date.parse(s[i - 1].d) < MIN_CHANGE_GAP_MS) return false;
  return true;
}

function hasId(p, id) { return p.id === id || (p.ids && p.ids.indexOf(id) >= 0); }

/** prevPrice и короткая история для карточки. */
function applyHistory(items, hist) {
  for (const it of items) {
    delete it.prevPrice; delete it.priceHist;
    if (it.priceMin == null) continue;
    const s = hist.series[it.supplierId + '|' + productKey(it)];
    if (!s || s.length < 2 || !reliableSeries(s)) continue;
    let idx = s.findIndex((p) => hasId(p, it.id));
    if (idx < 0) continue;
    if (idx > 0) it.prevPrice = s[idx - 1].p;
    it.priceHist = s.slice(Math.max(0, idx - 7), idx + 1).map((p) => [p.d.slice(0, 16), p.p]);
    if (it.priceHist.length < 2) delete it.priceHist;
  }
}

function hashPhotos(items) {
  const cache = loadJson(HASH_PATH, {});
  const need = items.map((it) => it.photo).filter((p) => p && !cache[p] && fs.existsSync(path.join(ROOT, p)));
  if (need.length) {
    const r = spawnSync('python3', [HASH_PY], { cwd: ROOT, input: need.join('\n'), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    if (r.status === 0) Object.assign(cache, JSON.parse(r.stdout || '{}'));
    else console.error('photo_hash.py: ' + (r.stderr || r.error));
  }
  const used = new Set(items.map((it) => it.photo));
  const out = {};
  Object.keys(cache).sort().forEach((k) => { if (used.has(k)) out[k] = cache[k]; });
  writeIfChanged(HASH_PATH, out);
  return out;
}

function enrich(feed, hist, hashes, nowMs) {
  const items = feed.items || [];
  for (const it of items) {
    it.text = String(it.text || '').replace(/(https?:\/\/)?t\.me\/\+\d{7,}/gi, '');
    const c = extractContact(it.text, it.channel);
    if (c) it.contact = c; else delete it.contact;
    if (hashes && hashes[it.photo]) it.dhash = hashes[it.photo]; else if (hashes) delete it.dhash;
  }
  const groups = groupItems(items);
  hist = updateHistory(hist, items, nowMs);
  applyHistory(items, hist);
  return { feed, hist, groups };
}

module.exports = { extractContact, hamming, usableHash, titleTokens, jaccard, groupItems, productKey, updateHistory, applyHistory, enrich };

if (require.main === module) {
  const feed = loadJson(FEED_PATH, null);
  if (!feed) { console.error('Нет data/feed.json'); process.exit(1); }
  const hashes = hashPhotos(feed.items || []);
  const r = enrich(feed, loadJson(HIST_PATH, null), hashes, Date.now());
  const items = feed.items;
  feed.stats = Object.assign({}, feed.stats, {
    groups: r.groups,
    grouped: items.filter((x) => x.grp).length,
    withContact: items.filter((x) => x.contact).length,
    priceChanges: items.filter((x) => x.prevPrice != null).length,
  });
  // updated_at не трогаем — он от сборки ленты
  const f1 = writeIfChanged(FEED_PATH, feed);
  const f2 = writeIfChanged(HIST_PATH, r.hist);
  console.log(JSON.stringify(feed.stats));
  console.log('enrich: feed ' + (f1 ? 'обновлён' : 'без изменений') + ', история цен ' + (f2 ? 'обновлена' : 'без изменений') + ', рядов ' + Object.keys(r.hist.series).length);
}
