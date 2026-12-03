#!/usr/bin/env node
/* Собирает ленту свежих постов из публичных t.me/s/<канал> проверенных Telegram-поставщиков.
 * Скачивает и сжимает фото, пишет data/feed.json, удаляет устаревшие фото.
 *   node scripts/update_feed.js
 *   node scripts/update_feed.js --limit 10 --delay-min 1200 --delay-max 2200
 * Коммит делает вызывающая сторона (GitHub Actions), если файл изменился.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const preview = require('./sources/telegram_preview.js');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d; };
const flag = (n) => args.includes(n);
const DAYS = Math.max(3, +opt('--days', 8));
const LIMIT = Math.max(0, +opt('--limit', 0));
const MAX_POSTS = Math.max(3, +opt('--max-posts', 8));
const DELAY_MIN = Math.max(800, +opt('--delay-min', 2000));
const DELAY_MAX = Math.max(DELAY_MIN, +opt('--delay-max', 3500));
const MAX_PHOTOS = Math.max(50, +opt('--max-photos', 900));
const PHOTO_DIR = path.join(ROOT, 'assets/feed');
const FEED_PATH = path.join(ROOT, 'data/feed.json');
const CATALOG_PATH = path.join(ROOT, 'data/catalog.json');
const COMPRESS = path.join(ROOT, 'scripts/compress_photo.py');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function loadJson(p, fallback) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return fallback; }
}

function supplierChannel(s) {
  if (s.channel) return String(s.channel).replace(/^@/, '').trim();
  const ch = (s.channels || [])[0];
  if (ch && ch.name) return String(ch.name).replace(/^@/, '').trim();
  return '';
}

function pickSources(catalog) {
  const out = [];
  const seen = new Set();
  for (const s of catalog.suppliers || []) {
    if (s.demo) continue;
    if (!s.verified) continue;
    const ch = supplierChannel(s);
    if (!ch || /^demo_/i.test(ch) || !/^[\w]{3,64}$/i.test(ch)) continue;
    // Свои каналы: тип telegram или каталог с собственным каналом. Общие витрины рынка — нет.
    if (s.kind === 'showcase') continue;
    const key = ch.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: s.id,
      name: s.name,
      channel: ch,
      kind: s.kind || '',
      markets: s.markets || [],
      pavilion: s.pavilion || '',
      category: s.category || '',
      placeUnclear: !!s.placeUnclear,
    });
  }
  out.sort((a, b) => (a.kind === 'telegram' ? 0 : 1) - (b.kind === 'telegram' ? 0 : 1) || a.name.localeCompare(b.name, 'ru'));
  return out;
}

function sinceIso(days) {
  return new Date(Date.now() - days * 86400 * 1000).toISOString();
}

function photoName(channel, postId) {
  const ch = String(channel).replace(/[^\w]+/g, '_');
  return ch + '_' + String(postId).replace(/[^\d]/g, '') + '.webp';
}

async function download(url, dest, ua) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': ua || preview.UA,
      Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      Referer: 'https://t.me/',
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) throw new Error('http_' + res.status);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 800) throw new Error('too_small');
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, buf);
  return dest;
}

function compress(src, dest) {
  const r = spawnSync('python3', [COMPRESS, src, dest, '560', '72'], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error((r.stderr || r.stdout || 'compress failed').slice(0, 200));
  const out = (r.stdout || '').trim() || dest;
  if (!fs.existsSync(out) || fs.statSync(out).size < 400) throw new Error('compress_empty');
  return out;
}

async function ensurePhoto(item, url, existing) {
  const name = photoName(item.channel, item.postId);
  const dest = path.join(PHOTO_DIR, name);
  const rel = 'assets/feed/' + name;
  if (existing.has(rel) && fs.existsSync(path.join(ROOT, rel))) return rel;
  if (fs.existsSync(dest) && fs.statSync(dest).size > 400) return rel;
  const tmp = path.join('/tmp', 'narynke-photo-' + name.replace(/[^\w.]+/g, '_') + '.bin');
  await download(url, tmp);
  const out = compress(tmp, dest);
  try { fs.unlinkSync(tmp); } catch (e) {}
  const finalRel = path.relative(ROOT, out).replace(/\\/g, '/');
  return finalRel;
}

function stableItem(it) {
  return {
    id: it.id,
    channel: it.channel,
    postId: it.postId,
    post: it.post,
    date: it.date,
    title: it.title,
    text: it.text,
    priceMin: it.priceMin,
    priceMax: it.priceMax,
    category: it.category,
    wholesale: it.wholesale,
    wholesaleFlags: it.wholesaleFlags,
    photo: it.photo,
    supplierId: it.supplierId,
    supplierName: it.supplierName,
    markets: it.markets,
    pavilion: it.pavilion,
    placeUnclear: !!it.placeUnclear,
  };
}

(async () => {
  const catalog = loadJson(CATALOG_PATH, { suppliers: [] });
  let sources = pickSources(catalog);
  if (LIMIT) sources = sources.slice(0, LIMIT);
  const prev = loadJson(FEED_PATH, { items: [] });
  const prevMap = new Map((prev.items || []).map((x) => [x.id, x]));
  const since = sinceIso(DAYS);
  const cutoff = Date.parse(since);
  console.log(`Источников: ${sources.length}, окно ${DAYS} дн., с ${since}, постов на канал ≤ ${MAX_POSTS}`);

  const kept = [];
  const seen = new Set();
  let fetched = 0, added = 0, skippedContra = 0, skippedNoPhoto = 0, skippedOld = 0, errors = 0, photosOk = 0, photosFail = 0;

  for (let i = 0; i < sources.length; i++) {
    const s = sources[i];
    process.stdout.write(`[${i + 1}/${sources.length}] t.me/s/${s.channel} … `);
    const res = await preview.fetchChannel(s.channel, { maxPosts: MAX_POSTS, since, log: () => {}, timeout: 20000 });
    fetched++;
    if (!res.ok) {
      errors++;
      console.log(res.reason || 'fail');
    } else {
      let n = 0;
      for (const p of res.posts) {
        if (p.date && Date.parse(p.date) < cutoff) { skippedOld++; continue; }
        if (p.contra || preview.isContraSource(p.channel, s.name)) { skippedContra++; continue; }
        if (!p.photos.length) { skippedNoPhoto++; continue; }
        if (seen.has(p.id)) continue;
        seen.add(p.id);
        let photo = (prevMap.get(p.id) || {}).photo || '';
        if (!photo || !fs.existsSync(path.join(ROOT, photo))) {
          if (photosOk + photosFail >= MAX_PHOTOS) continue;
          try {
            photo = await ensurePhoto({ channel: p.channel, postId: p.postId }, p.photos[0], new Set());
            photosOk++;
          } catch (e) {
            photosFail++;
            continue; // без локального фото в ленту не кладём
          }
        }
        // телефонные t.me/+цифры из текста убираем
        p.text = String(p.text || '').replace(/(https?:\/\/)?t\.me\/\+\d{7,}/gi, '');
        const fb = preview.titleFallback(s.category, s.name);
        p.title = preview.titleFromText(p.text, fb) || fb || 'Товар';
        kept.push(stableItem({
          id: p.id,
          channel: p.channel,
          postId: p.postId,
          post: p.postUrl,
          date: p.date,
          title: p.title,
          text: p.text || '',
          priceMin: p.priceMin,
          priceMax: p.priceMax,
          category: preview.guessCategory(p.text, s.category),
          wholesale: p.wholesale,
          wholesaleFlags: p.wholesaleFlags,
          photo,
          supplierId: s.id,
          supplierName: s.name,
          markets: s.markets,
          pavilion: s.pavilion,
          placeUnclear: s.placeUnclear,
        }));
        if (!prevMap.has(p.id)) added++;
        n++;
      }
      console.log(`ok, постов с фото ${n}${res.posts.length ? '' : ', пусто'}`);
    }
    if (i < sources.length - 1) {
      const wait = DELAY_MIN + Math.floor(Math.random() * (DELAY_MAX - DELAY_MIN + 1));
      await sleep(wait);
    }
  }

  // Keep previous items still in window if we didn't refresh that channel (errors / limit)
  const fetchedChannels = new Set(sources.map((s) => s.channel.toLowerCase()));
  for (const it of prev.items || []) {
    if (seen.has(it.id)) continue;
    if (it.date && Date.parse(it.date) < cutoff) continue;
    if (!it.photo || !fs.existsSync(path.join(ROOT, it.photo))) continue;
    // If we successfully scanned this channel, drop items no longer on the preview (they'll fall out naturally via date too)
    const ch = String(it.channel || '').toLowerCase();
    if (fetchedChannels.has(ch) && sources.length && !flag('--keep-missing')) {
      // If the channel was fetched ok, skip stale ids not in preview window? Safer to keep until date expires.
    }
    if (preview.isContraSource(it.channel, it.supplierName) || preview.isContraText(it.text)) {
      skippedContra++;
      continue;
    }
    it.text = String(it.text || '').replace(/(https?:\/\/)?t\.me\/\+\d{7,}/gi, '');
    const fb = preview.titleFallback(it.category, it.supplierName || it.channel);
    it.title = preview.titleFromText(it.text, fb) || fb || it.title || 'Товар';
    seen.add(it.id);
    kept.push(stableItem(it));
  }

  kept.sort((a, b) => Date.parse(b.date || 0) - Date.parse(a.date || 0) || String(b.id).localeCompare(String(a.id)));

  const usedPhotos = new Set(kept.map((x) => x.photo));
  fs.mkdirSync(PHOTO_DIR, { recursive: true });
  let pruned = 0;
  for (const f of fs.readdirSync(PHOTO_DIR)) {
    const rel = 'assets/feed/' + f;
    if (!usedPhotos.has(rel)) {
      try { fs.unlinkSync(path.join(PHOTO_DIR, f)); pruned++; } catch (e) {}
    }
  }

  const feed = {
    version: 1,
    updated_at: new Date().toISOString(),
    days_kept: DAYS,
    stats: {
      sources: sources.length,
      fetched,
      items: kept.length,
      added,
      skippedContra,
      skippedNoPhoto,
      skippedOld,
      errors,
      photosOk,
      photosFail,
      pruned,
    },
    items: kept,
  };

  fs.mkdirSync(path.dirname(FEED_PATH), { recursive: true });
  const next = JSON.stringify(feed, null, 2) + '\n';
  const prevRaw = fs.existsSync(FEED_PATH) ? fs.readFileSync(FEED_PATH, 'utf8') : '';
  // Compare without updated_at so identical content doesn't look changed
  const strip = (s) => s.replace(/"updated_at": "[^"]+"/, '"updated_at": ""');
  const changed = strip(prevRaw) !== strip(next);
  if (changed) fs.writeFileSync(FEED_PATH, next);
  else if (!fs.existsSync(FEED_PATH)) fs.writeFileSync(FEED_PATH, next);
  else console.log('Существенных изменений нет, data/feed.json не перезаписываем (кроме проверки).');

  if (changed) fs.writeFileSync(FEED_PATH, next);
  console.log(JSON.stringify(feed.stats, null, 2));
  console.log('Лента: ' + kept.length + ' постов, файл ' + (changed ? 'обновлён' : 'без изменений') + ', фото удалено: ' + pruned);
  // marker for CI
  const marker = path.join(ROOT, '.run/feed_changed');
  try { fs.mkdirSync(path.dirname(marker), { recursive: true }); fs.writeFileSync(marker, changed ? '1' : '0'); } catch (e) {}
  process.exit(0);
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
