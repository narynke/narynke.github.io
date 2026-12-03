/* telegram_preview.js — публичные веб-превью каналов https://t.me/s/<канал> (без входа).
 * Паузы, честный User-Agent, без обхода блокировок. Контракт fetchProducts(ctx) сохранён. */
'use strict';

const DEFAULT_UA = 'NarynkeFeed/1.0 (public t.me/s indexer for https://narynke.github.io/; no login)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* Бренды и формулы контрафакта/пародий в тексте поста — такие посты в ленту не берём. */
const CONTRA_RE = new RegExp(
  [
    'контрафакт',
    'реплик[аиуе]',
    'люкс[\\s-]*копи',
    'копи[яия][\\s-]*люкс',
    '\\b1\\s*:\\s*1\\b',
    'как оригинал',
    'не оригинал',
    '\\bnike\\b', 'найк',
    '\\badidas\\b', 'адидас',
    '\\bgucci\\b', 'гуччи',
    'louis\\s*vuitton', 'луи\\s*витт',
    '\\bsupreme\\b', 'суприм',
    'stone\\s*island', 'стон\\s*айленд',
    'chrome\\s*hearts?', 'хроум\\s*харт',
    '\\bbalenciaga\\b', 'баленсиаг',
    '\\bprada\\b', 'прада',
    '\\bchanel\\b', 'шанель',
    '\\bdior\\b', '\\bдиор\\b',
    '\\bmoncler\\b', 'монклер',
    'off[\\s-]?white',
    '\\byeezy\\b',
    'canada\\s*goose',
    'north\\s*face',
    '\\bhermes\\b', 'гермес',
    '\\bversace\\b', 'версаче',
    '\\bburberry\\b',
    '\\bfendi\\b',
    '\\bgivenchy\\b',
  ].join('|'),
  'i'
);
const CH_BRAND_RE = /(?:^|[^А-Яа-яA-Za-z0-9_])CH(?:[^А-Яа-яA-Za-z0-9_]|$)/;

const END = '(?=$|[^А-Яа-яA-Za-z0-9])';
const WHOLESALE_RE = new RegExp(
  'опт(?:ом|овая|овый|овые)?' + END +
  '|розниц[аеуы]' + END +
  '|размерн(?:ый|ая)\\s+ряд|линейк[ауие]' + END +
  '|от\\s*\\d+\\s*(?:шт|штук|пар)' + END +
  '|упаковк[ауие]' + END +
  '|пакет[аеуы]?' + END +
  '|ряд\\s+размеров|минималк[ауие]' + END,
  'i'
);

const CAT_RULES = [
  ['Штаны и джоггеры', /джоггер|джогер|штаны|брюки|спорт\s*штаны|трико\b|спортивк/i],
  ['Худи и свитшоты', /худи|свитшот|толстовк/i],
  ['Куртки и пуховики', /куртк|пуховик|бомбер|дублён|дублен|парка|ветровк|пальто|шуб[ка]/i],
  ['Джинсы', /джинс/i],
  ['Футболки', /футболк|майк[аи]/i],
  ['Обувь', /обув|кроссов|кед[ыа]|ботин|сапог|туфл|босон|сланц|тапоч/i],
  ['Детская одежда', /детск|для детей|для мальчик|для девоч|kids|0[-–]\s*7/i],
  ['Аксессуары', /сумк|рюкзак|ремень|ремни|очк[аи]|шапк|шарф|перчат|украшен|кошел/i],
  ['Косметика и парфюмерия', /косметик|парфюм|помад|крем\b|шампунь|тушь/i],
  ['Праздник и декор', /новогодн|игрушк|декор|гирлянд|ёлка|елка/i],
];

function decodeEntities(s) {
  return String(s || '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(x?[0-9a-fA-F]+);/g, function (_, n) {
      var code = n[0] === 'x' || n[0] === 'X' ? parseInt(n.slice(1), 16) : parseInt(n, 10);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    });
}

function stripTags(s) {
  return decodeEntities(String(s || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<[^>]+>/g, ''))
    .replace(/\r/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function isContraText(text) {
  const t = String(text || '');
  if (CONTRA_RE.test(t)) return true;
  if (CH_BRAND_RE.test(t)) return true;
  return false;
}

/** Имя канала / username: те же бренды, с разбором _- и CamelCase. */
function expandSourceName(s) {
  return String(s || '')
    .replace(/[_\-.]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
}

function isContraSource(channel, name) {
  const blob = [expandSourceName(channel), expandSourceName(name)].filter(Boolean).join(' ');
  return blob ? isContraText(blob) : false;
}

function isContraPost(post, source) {
  const ch = (post && post.channel) || (source && (source.channel || source.telegram)) || '';
  const name = (source && (source.name || source.supplierName)) || (post && post.supplierName) || '';
  return isContraText(post && post.text) || isContraText(post && post.title) || isContraSource(ch, name);
}

function wholesaleFlags(text) {
  const t = String(text || '');
  const flags = [];
  if (/опт(?:ом|овая|овый|овые)?/i.test(t)) flags.push('опт');
  if (/розниц[аеу]/i.test(t)) flags.push('розница');
  if (/размерн(?:ый|ая)\s+ряд|ряд\s+размеров/i.test(t)) flags.push('размерный ряд');
  if (/линейк[ауи]/i.test(t)) flags.push('линейка');
  const pack = t.match(/от\s*(\d+)\s*(?:шт|штук|пар)\b/i);
  if (pack) flags.push('от ' + pack[1] + ' шт');
  if (/пакет[аеуы]?(?=$|[^А-Яа-яA-Za-z0-9])|упаковк[ауие](?=$|[^А-Яа-яA-Za-z0-9])/i.test(t)) flags.push('упаковка');
  if (/минималк[ауи]/i.test(t)) flags.push('минималка');
  return flags;
}

function guessCategory(text, fallback) {
  const t = String(text || '');
  for (const [cat, re] of CAT_RULES) {
    if (re.test(t)) return cat;
  }
  const fb = String(fallback || '');
  // взять первый кусок категории поставщика
  const first = fb.split(/[;|/]/)[0].trim();
  return first || '';
}

/** Надёжный разбор цены. Нет уверенности — возвращаем {min:null,max:null}, цену не выдумываем. */
function extractPrice(text) {
  const t = String(text || '').replace(/\u00a0/g, ' ').replace(/[‐‑‒–—]/g, '-');
  const nums = [];
  const cur = '(?:₽|руб(?:лей|ля|ль|\.)?|р(?:уб)?\.?|rub)(?=$|[^А-Яа-яA-Za-z0-9])';
  const re = new RegExp(
    '(?:цена(?:\\s*(?:опт(?:ом)?|розниц[аы]|за\\s+(?:шт|штуку|пару|пакет|уп\\.?)))?\\s*[:\\-–]?\\s*)?' +
    '(\\d{1,3}(?:[ \\u00a0]?\\d{3})+|\\d{2,6})\\s*(?:[-–]\\s*(\\d{1,3}(?:[ \\u00a0]?\\d{3})+|\\d{2,6}))?\\s*' + cur,
    'gi'
  );
  let m;
  while ((m = re.exec(t))) {
    const a = parseInt(String(m[1]).replace(/\s/g, ''), 10);
    const b = m[2] ? parseInt(String(m[2]).replace(/\s/g, ''), 10) : a;
    if (a >= 50 && a <= 200000) nums.push(a, b >= 50 && b <= 200000 ? b : a);
  }
  {
    const re2 = /(?:цена|опт(?:ом)?|розница)(?:[^\d\n]{0,40}?)(\d{1,3}(?:[ \u00a0]?\d{3})+|\d{2,6})(?=$|\s|[,.;!?]|$)/gi;
    while ((m = re2.exec(t))) {
      const a = parseInt(String(m[1]).replace(/\s/g, ''), 10);
      if (a >= 50 && a <= 200000) nums.push(a);
    }
  }
  if (!nums.length) return { min: null, max: null };
  const min = Math.min.apply(null, nums);
  const max = Math.max.apply(null, nums);
  return { min, max: max === min ? min : max };
}

const SERVICE_WORD = /^(?:new|новинк[аиу]?|нова[яю]\s+коллекци[яию]|новы[йе]\s+цвет(?:а|ов)?|hit|хит(?:\s+сезона)?|sale|акци[яи]|top|топ|best|super|супер(?:\s+распродажа)?|must\s*have|in\s*stock|в\s*наличии|promo|промо|hot|collection|коллекци[яию]|распродажа|предзаказ|exclusive|эксклюзив|advert)(?=$|[^А-Яа-яA-Za-z0-9])/i;
const LEAD_EMOJI = /^(?:\p{Extended_Pictographic}|\p{Emoji_Presentation}|\p{Emoji_Modifier}|\p{Emoji_Modifier_Base}|\p{Emoji_Component}|[\u200d\ufe0f\u20e3\u00a9\u00ae\u203c-\u3299\u2300-\u23ff\u2500-\u27bf])+/u;
const LEAD_HASH = /^#[\wА-Яа-яЁё0-9_]+/u;
const LEAD_PUNCT = /^[\s|*·•●○▪▸►▶︎\-–—_~^+=.,:;!¡?¿/\\'"`«»“”()[\]{}]+/u;
const TRAIL_EMOJI = /(?:\p{Extended_Pictographic}|\p{Emoji_Presentation}|[\u200d\ufe0f\u20e3])+$/u;

function stripLeadingNoise(s) {
  let t = decodeEntities(String(s || '')).replace(/\s+/g, ' ').trim();
  for (let i = 0; i < 24 && t; i++) {
    const prev = t;
    t = t.replace(LEAD_EMOJI, '').replace(LEAD_HASH, '').replace(SERVICE_WORD, '').replace(LEAD_PUNCT, '').trim();
    if (t === prev) break;
  }
  t = t.replace(TRAIL_EMOJI, '').replace(LEAD_PUNCT, '').trim();
  return t;
}

function isMeaningfulTitle(s) {
  return /[A-Za-zА-Яа-яЁё]{2,}/.test(String(s || ''));
}

function truncateTitle(s, max) {
  max = max || 90;
  s = String(s || '');
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const sp = cut.lastIndexOf(' ');
  return (sp > 40 ? cut.slice(0, sp) : cut) + '…';
}

function titleFallback(category, supplierName) {
  const cat = String(category || '').split(/[;|/]/)[0].split(':')[0].trim();
  const name = String(supplierName || '').trim();
  if (cat && name) return truncateTitle(cat, 48) + ' · ' + name;
  return cat || name || '';
}

function titleFromText(text, fallback) {
  const lines = decodeEntities(String(text || '')).split(/\n+/).map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  for (const line of lines) {
    const s = stripLeadingNoise(line);
    if (isMeaningfulTitle(s)) return truncateTitle(s);
  }
  const fb = String(fallback || '').trim();
  return fb || '';
}

function displayTitle(item) {
  const it = item || {};
  const fb = titleFallback(it.category, it.supplierName || it.channel);
  const fromText = titleFromText(it.text || '', fb);
  if (fromText) return fromText;
  const cleaned = stripLeadingNoise(it.title || '');
  if (isMeaningfulTitle(cleaned)) return truncateTitle(cleaned);
  return fb || 'Товар';
}

function parsePreviewHtml(html, channelHint) {
  const posts = [];
  const parts = String(html || '').split(/(?=<div class="tgme_widget_message )/);
  for (const part of parts) {
    const idm = part.match(/data-post="([^"]+)"/);
    if (!idm) continue;
    const id = idm[1];
    const [ch, num] = id.split('/');
    if (channelHint && ch && ch.toLowerCase() !== String(channelHint).toLowerCase()) continue;
    if (!num || !/^\d+$/.test(num)) continue;
    const datem = part.match(/<time[^>]*datetime="([^"]+)"/);
    const date = datem ? datem[1] : '';
    const textm = part.match(/class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/);
    const text = stripTags(textm ? textm[1] : '');
    const photos = [];
    const wrapRe = /class="tgme_widget_message_photo_wrap[^"]*"[^>]*style="[^"]*url\(['"]?([^'")\s]+)/g;
    let pm;
    while ((pm = wrapRe.exec(part))) {
      const u = pm[1].replace(/&amp;/g, '&');
      if (/^https?:\/\//i.test(u) && photos.indexOf(u) < 0) photos.push(u);
    }
    // video preview as last resort only if no still photo
    if (!photos.length) {
      const vRe = /class="tgme_widget_message_video_thumb[^"]*"[^>]*style="[^"]*url\(['"]?([^'")\s]+)/g;
      while ((pm = vRe.exec(part))) {
        const u = pm[1].replace(/&amp;/g, '&');
        if (/^https?:\/\//i.test(u) && photos.indexOf(u) < 0) photos.push(u);
      }
    }
    const price = extractPrice(text);
    const flags = wholesaleFlags(text);
    posts.push({
      id,
      channel: ch,
      postId: num,
      postUrl: 'https://t.me/' + ch + '/' + num,
      date,
      text,
      title: titleFromText(text),
      photos,
      priceMin: price.min,
      priceMax: price.max,
      wholesale: flags.length > 0,
      wholesaleFlags: flags,
      contra: isContraText(text),
    });
  }
  const ogm = String(html || '').match(/property="og:image"\s+content="([^"]+)"/) ||
    String(html || '').match(/content="([^"]+)"\s+property="og:image"/);
  const avatar = ogm ? ogm[1].replace(/&amp;/g, '&') : '';
  return { posts, avatar };
}

async function fetchText(url, { ua, timeout, headers } = {}) {
  const res = await fetch(url, {
    headers: Object.assign({
      'User-Agent': ua || DEFAULT_UA,
      Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'ru-RU,ru;q=0.9,en;q=0.5',
    }, headers || {}),
    redirect: 'follow',
    signal: AbortSignal.timeout(timeout || 20000),
  });
  return res;
}

async function fetchChannel(channel, opts) {
  const log = (opts && opts.log) || function () {};
  const ch = String(channel || '').replace(/^@/, '').trim();
  if (!ch || !/^[\w]{3,64}$/i.test(ch)) return { ok: false, reason: 'bad_channel', posts: [], channel: ch };
  const url = 'https://t.me/s/' + encodeURIComponent(ch);
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetchText(url, opts);
      if (res.status === 429) {
        const wait = Math.min(90, +(res.headers.get('retry-after') || 20 * attempt));
        log('    429 ' + ch + ' — ждём ' + wait + ' с');
        await sleep(wait * 1000);
        continue;
      }
      if (res.status === 404) return { ok: false, reason: 'not_found', posts: [], channel: ch, status: 404 };
      if (res.status >= 400) return { ok: false, reason: 'http_' + res.status, posts: [], channel: ch, status: res.status };
      const html = await res.text();
      if (/channel with username/i.test(html) || /tgme_page_icon[^\n]*tgme_icon_user/i.test(html) && /does not exist/i.test(html)) {
        return { ok: false, reason: 'not_found', posts: [], channel: ch, status: res.status };
      }
      const parsed = parsePreviewHtml(html, ch);
      let posts = parsed.posts;
      const since = opts && opts.since ? Date.parse(opts.since) : 0;
      if (since) posts = posts.filter((p) => !p.date || Date.parse(p.date) >= since);
      const max = (opts && opts.maxPosts) || 12;
      if (posts.length > max) posts = posts.slice(-max);
      return { ok: true, reason: 'ok', posts, channel: ch, avatar: parsed.avatar, status: res.status };
    } catch (e) {
      if (attempt === maxAttempts) return { ok: false, reason: 'network:' + (e.message || e), posts: [], channel: ch };
      await sleep(2000 * attempt);
    }
  }
  return { ok: false, reason: 'unknown', posts: [], channel: ch };
}

async function fetchProducts(ctx) {
  ctx = ctx || {};
  const log = ctx.log || console.log;
  const suppliers = ctx.suppliers || [];
  const maxPosts = ctx.maxPostsPerChannel || 8;
  const since = ctx.since;
  const delayMin = ctx.delayMin || 2000;
  const delayMax = ctx.delayMax || 4000;
  const rows = [];
  let i = 0;
  for (const s of suppliers) {
    const ch = (s.channel || (s.channels && s.channels[0] && s.channels[0].name) || '').replace(/^@/, '');
    if (!ch) continue;
    if (s.demo) continue;
    if (s.verified === false) continue;
    i += 1;
    log('[' + i + '] t.me/s/' + ch);
    const res = await fetchChannel(ch, { maxPosts, since, log, ua: ctx.ua, timeout: ctx.timeout });
    for (const p of res.posts || []) {
      if (p.contra) continue;
      if (!p.photos.length) continue;
      rows.push({
        product_group: (p.id || '').toLowerCase().replace(/[^\w]+/g, '-'),
        title: p.title || 'Товар из канала',
        category: guessCategory(p.text, s.category),
        price_min: p.priceMin == null ? '' : p.priceMin,
        price_max: p.priceMax == null ? '' : p.priceMax,
        photo_url: p.photos[0],
        supplier_id: s.id,
        tg_post: p.postUrl,
        post_alive: 'да',
        post_checked_at: new Date().toISOString().slice(0, 10),
        is_demo: '',
        _date: p.date,
        _text: p.text,
        _flags: p.wholesaleFlags,
      });
    }
    if (res.reason && res.reason !== 'ok') log('    ' + ch + ' — ' + res.reason);
    const wait = delayMin + Math.floor(Math.random() * Math.max(0, delayMax - delayMin));
    await sleep(wait);
  }
  return rows;
}

module.exports = {
  name: 'telegram_preview',
  implemented: true,
  UA: DEFAULT_UA,
  fetchProducts,
  fetchChannel,
  parsePreviewHtml,
  extractPrice,
  wholesaleFlags,
  isContraText,
  isContraSource,
  isContraPost,
  guessCategory,
  titleFromText,
  titleFallback,
  displayTitle,
  stripLeadingNoise,
  CONTRA_RE,
};
