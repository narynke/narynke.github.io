/* core.js — общая логика для сайта (браузер) и для сборки (Node):
 * разбор CSV, нормализация, проверка записей, сборка каталога.
 * Работает без зависимостей. В браузере доступен как window.Core, в Node — require('./core.js').
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Core = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MARKETS = ['Садовод', 'ТЯК', 'Южные ворота'];
  var SUPPLIER_COLS = ['supplier_id', 'supplier_name', 'market', 'pavilion', 'category', 'tg_channel',
    'other_links', 'source', 'verified', 'notes', 'contacts', 'is_demo'];
  var PRODUCT_COLS = ['product_group', 'title', 'category', 'price_min', 'price_max', 'photo_url', 'market',
    'pavilion', 'supplier_id', 'supplier_name', 'tg_channel', 'tg_post', 'post_alive', 'contacts', 'is_demo',
    'post_checked_at'];

  /* ---------- CSV ---------- */
  // Разбор CSV: кавычки, переносы строк внутри ячеек, BOM, разделитель , ; или табуляция (автоопределение).
  function parseCSV(text) {
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    var firstLine = text.split(/\r?\n/, 1)[0] || '';
    var delim = ',';
    var best = -1, cands = [',', ';', '\t'];
    for (var i = 0; i < cands.length; i++) {
      var c = firstLine.split(cands[i]).length;
      if (c > best) { best = c; delim = cands[i]; }
    }
    var rows = [], row = [], field = '', inQ = false, line = 1, rowLine = 1;
    for (var p = 0; p < text.length; p++) {
      var ch = text[p];
      if (inQ) {
        if (ch === '"') {
          if (text[p + 1] === '"') { field += '"'; p++; } else inQ = false;
        } else { if (ch === '\n') line++; field += ch; }
      } else if (ch === '"') inQ = true;
      else if (ch === delim) { row.push(field); field = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[p + 1] === '\n') p++;
        row.push(field); field = '';
        rows.push({ cells: row, line: rowLine }); row = []; line++; rowLine = line;
      } else field += ch;
    }
    if (field !== '' || row.length) { row.push(field); rows.push({ cells: row, line: rowLine }); }
    rows = rows.filter(function (r) { return r.cells.some(function (c) { return c.trim() !== ''; }); });
    if (!rows.length) return { header: [], records: [], delimiter: delim };
    var header = rows[0].cells.map(function (h) { return h.trim().toLowerCase().replace(/\s+/g, '_'); });
    var records = [];
    for (var r = 1; r < rows.length; r++) {
      var o = { _line: rows[r].line };
      for (var k = 0; k < header.length; k++) if (header[k]) o[header[k]] = (rows[r].cells[k] || '').trim();
      records.push(o);
    }
    return { header: header, records: records, delimiter: delim };
  }

  // Ссылка на Google-таблицу -> ссылка на CSV. Публикация «в интернете» (pub?output=csv) надёжнее всего.
  function toCsvUrl(url) {
    url = String(url || '').trim();
    var m = url.match(/docs\.google\.com\/spreadsheets\/d\/([^/]+)\/(?!pub)/);
    if (m && m[1] !== 'e') {
      var g = url.match(/[#&?]gid=(\d+)/);
      return 'https://docs.google.com/spreadsheets/d/' + m[1] + '/export?format=csv' + (g ? '&gid=' + g[1] : '');
    }
    if (/\/pub\?/.test(url) && !/output=csv/.test(url)) return url + '&output=csv';
    return url;
  }

  /* ---------- простые нормализаторы ---------- */
  var TR = { а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'c',ч:'ch',ш:'sh',щ:'sch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya' };
  // slug('Мода Оптом 24') -> 'moda-optom-24'. С keepUnderscore подчёркивания остаются (так id совпадает с именем канала).
  function slug(s, keepUnderscore) {
    s = String(s || '').toLowerCase();
    var out = '';
    for (var i = 0; i < s.length; i++) out += (TR[s[i]] !== undefined ? TR[s[i]] : s[i]);
    return out.replace(keepUnderscore ? /[^a-z0-9_]+/g : /[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }
  function idSlug(s) { return slug(s, true); }
  function normText(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е').trim(); }
  function truthy(v) { return /^(да|yes|true|1|y|\+|✓|✔|v|verified|проверен|проверена|проверено)$/i.test(String(v).trim()); }
  function falsy(v) { return v === '' || /^(нет|no|false|0|n|-|—|x|✗|не проверен|не проверена|не проверено|unverified)$/i.test(String(v).trim()); }

  // Словарь названий рынков задаётся в config.js (MARKET_ALIASES). Ключ: нижний регистр, без ё, одиночные пробелы.
  var aliasKey = function (s) { return normText(s).replace(/\s+/g, ' '); };
  function normMarket(raw, aliases) {
    var k = aliasKey(raw);
    if (!k) return { value: '', known: false };
    aliases = aliases || {};
    for (var key in aliases) if (aliasKey(key) === k) return { value: aliases[key], known: true };
    return { value: String(raw).trim().replace(/\s+/g, ' '), known: false };
  }

  // «Садовод / ТЯК Москва / Южные ворота» -> {list:['Садовод','ТЯК','Южные ворота'], unknown:[...]}
  function normMarkets(raw, aliases) {
    var list = [], unknown = [];
    String(raw || '').split(/\s*[\/,;|]\s*/).forEach(function (t) {
      t = t.trim(); if (!t) return;
      var m = normMarket(t, aliases);
      if (m.known) { if (list.indexOf(m.value) < 0) list.push(m.value); }
      else if (unknown.indexOf(t) < 0) unknown.push(t);
    });
    return { list: list, unknown: unknown };
  }
  // Категории поставщика — свободный текст: «Справочник / новости, закупки для WB» -> ['Справочник', 'Новости', 'Закупки для WB']
  function splitCategories(raw) {
    var out = [];
    String(raw || '').split(/\s*[;|,\/]\s*/).forEach(function (t) {
      t = t.replace(/\s+/g, ' ').trim(); if (!t || t.length > 60) return;
      t = t.charAt(0).toUpperCase() + t.slice(1);
      if (out.indexOf(t) < 0) out.push(t);
    });
    return out;
  }

  // Телефонный t.me/+7900… или t.me/7900… (только цифры). Инвайты вида t.me/+AbC-xY с буквами — не телефон.
  function isPhoneTelegram(s) {
    s = String(s || '');
    if (/номер не заносится|\[номер/i.test(s)) return true;
    var m = s.match(/(?:t|telegram)\.me\/\+?(\d[\d\s()\-]{8,}\d)\/?$/i);
    if (m && !/[A-Za-z]/.test(m[1])) return true;
    if (/^\+?\d{10,15}$/.test(s.replace(/[\s()\-]/g, ''))) return true;
    return false;
  }
  function stripUrlJunk(u) { return String(u || '').replace(/[.,;:!?)]+$/g, ''); }

  var CH_RE = /^[A-Za-z][A-Za-z0-9_]{3,31}$/;
  // Канал: @name, name, t.me/name, https://t.me/name, t.me/s/name, telegram.me/name, t.me/+инвайт
  function parseTgChannel(raw) {
    var s = String(raw || '').trim();
    if (!s) return null;
    var inv = s.match(/^(?:https?:\/\/)?(?:www\.)?(?:t|telegram)\.me\/(?:\+([\w-]{6,})|joinchat\/([\w-]{6,}))\/?$/i);
    if (inv) {
      var tok = inv[1] || inv[2] || '';
      if (isPhoneTelegram(tok) || isPhoneTelegram(s)) return null; // телефонный t.me/+номер — не канал
      return { invite: true, url: 'https://t.me/' + (inv[1] ? '+' + inv[1] : 'joinchat/' + inv[2]) };
    }
    var m = s.match(/^(?:https?:\/\/)?(?:www\.)?(?:t|telegram)\.me\/(?:s\/)?([^/?#\s]+)(?:[/?#].*)?$/i);
    var name = m ? m[1] : s.replace(/^@/, '');
    if (!CH_RE.test(name)) return null;
    return { name: name.toLowerCase(), url: 'https://t.me/' + name };
  }
  // Пост: t.me/канал/123 (также /s/канал/123, ?single, ?embed=1), приватные t.me/c/<id>/<n>
  function parseTgPost(raw) {
    var s = String(raw || '').trim();
    if (!s) return null;
    var m = s.match(/^(?:https?:\/\/)?(?:www\.)?(?:t|telegram)\.me\/(?:s\/)?([A-Za-z][A-Za-z0-9_]{3,31})\/(\d{1,12})(?:[/?#].*)?$/i);
    if (m) return { channel: m[1].toLowerCase(), id: +m[2], key: m[1].toLowerCase() + '/' + m[2], url: 'https://t.me/' + m[1] + '/' + m[2] };
    m = s.match(/^(?:https?:\/\/)?(?:www\.)?(?:t|telegram)\.me\/c\/(\d{4,})\/(\d{1,12})(?:[/?#].*)?$/i);
    if (m) return { channel: null, id: +m[2], key: 'c/' + m[1] + '/' + m[2], url: 'https://t.me/c/' + m[1] + '/' + m[2], priv: true };
    return null;
  }
  // «Прочие ссылки» — свободный текст вида «Официальный сайт: https://x.ru; чат t.me/abc; админ @name; mail@x.ru».
  // Возвращает {links:[{u, l}], bad:[фрагмент]}: u — ссылка (https:// или mailto:), l — подпись из текста рядом (может быть пустой).
  function parseLinks(raw) {
    var links = [], bad = [], seen = {};
    function add(u, label) {
      u = stripUrlJunk(u);
      if (isPhoneTelegram(u)) return; // телефонные t.me/+номер не показываем
      label = String(label || '').replace(/[:\-–—\s]+$/, '').replace(/^[\s:\-–—]+/, '').trim();
      if (label.length > 40) label = '';
      if (seen[u]) return; seen[u] = 1; links.push({ u: u, l: label });
    }
    String(raw || '').split(/\s*[;\n|]\s*/).forEach(function (part) {
      part = part.trim(); if (!part) return;
      var found = 0, rest = part;
      // @username превращаем в t.me только если рядом явно сказано Telegram / телеграм / тг.
      var re = /(https?:\/\/[^\s,;<>"')]+)|(?:^|[\s(])((?:t|telegram|wa|vk|ok|instagram|youtube|facebook)\.(?:me|com|ru)\/[^\s,;<>"')]+)|(?:telegram|телеграм(?:ме)?|\bтг\b|\btg\b)\s*[:\-–—]?\s*@([A-Za-z][A-Za-z0-9_]{3,31})(?![\w@.])|([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})|((?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:ru|com|net|org|io|su|рф)(?:\/[^\s,;<>"')]*)?)/gi, m;
      var label = part;
      var items = [];
      while ((m = re.exec(part))) {
        var u = null, tok = m[0].trim();
        if (m[1]) u = m[1];
        else if (m[2]) u = 'https://' + m[2];
        else if (m[3]) u = 'https://t.me/' + m[3];
        else if (m[4]) u = 'mailto:' + m[4];
        else if (m[5]) u = 'https://' + m[5];
        if (u) { items.push([u.replace(/[.,]+$/, ''), tok]); }
      }
      items.forEach(function (it) { label = label.replace(it[1].replace(/^[(,]/, '').trim(), ' '); });
      items.forEach(function (it) {
        var u = it[0];
        if (/^https?:/i.test(u)) { try { var x = new URL(u); if (x.hostname.indexOf('.') < 0) throw 0; u = x.href; } catch (e) { bad.push(it[1]); return; } }
        add(u, items.length === 1 ? label : '');
        found++;
      });
    });
    return { links: links, bad: bad };
  }
  function parsePrice(raw) {
    var s = String(raw == null ? '' : raw).replace(/[\s\u00a0₽рРуб.р]+$/g, '').replace(/[\s\u00a0]/g, '').replace(',', '.');
    if (s === '') return { value: null };
    if (!/^\d+(\.\d+)?$/.test(s)) return { value: null, bad: true };
    return { value: Math.round(parseFloat(s)) };
  }
  function normAlive(raw) {
    var s = normText(raw);
    if (/^(да|yes|true|1|жив|жив[ао]?|alive|ok)$/.test(s)) return 'да';
    if (/^(нет|no|false|0|удален|удалён|dead|deleted)$/.test(s)) return 'нет';
    return 'не проверено';
  }
  function validPhoto(u) { return /^(https?:\/\/[^\s]+|(?:\.\/)?[\w\-./%]+\.(?:svg|png|jpe?g|webp|gif|avif))$/i.test(u); }

  /* ---------- сборка каталога ---------- */
  // Issue: {level:'error'|'warning', table, row, key, field, code, message, value}
  function makeReporter(limitPerCode) {
    var issues = [], counts = {};
    return {
      issues: issues,
      add: function (level, table, rec, key, field, code, message, value) {
        issues.push({ level: level, table: table, row: rec && rec._line || '', key: key || '', field: field || '', code: code, message: message, value: value == null ? '' : String(value).slice(0, 200) });
        counts[level] = (counts[level] || 0) + 1;
      },
      counts: counts
    };
  }

  function checkColumns(parsed, required, table, rep) {
    var header = parsed.header || (parsed.records && parsed.records[0] ? Object.keys(parsed.records[0]) : []);
    required.forEach(function (c) {
      if (header.indexOf(c) < 0) rep.add('error', table, null, '', c, 'missing_column', 'В таблице нет обязательной колонки «' + c + '»', '');
    });
  }

  function buildSuppliers(recs, rep, opts) {
    var byId = {}, list = [], nameMarket = {};
    recs.forEach(function (r) {
      var name = r.supplier_name || '';
      if (!name) { rep.add('error', 'suppliers', r, r.tg_channel, 'supplier_name', 'empty_required', 'Пустое имя поставщика — строка пропущена', ''); return; }
      var ch = null;
      if (r.tg_channel) {
        ch = parseTgChannel(r.tg_channel);
        if (!ch) rep.add('warning', 'suppliers', r, name, 'tg_channel', 'bad_tg_link', 'Некорректная ссылка на канал Telegram — поле очищено', r.tg_channel);
      } else rep.add('warning', 'suppliers', r, name, 'tg_channel', 'no_channel', 'Нет канала Telegram', '');
      var mks = normMarkets(r.market, opts.aliases);
      if (!mks.list.length && !mks.unknown.length) rep.add('warning', 'suppliers', r, name, 'market', 'empty_required', 'Не указан рынок', '');
      mks.unknown.forEach(function (u) { rep.add('warning', 'suppliers', r, name, 'market', 'unknown_market', 'Рынок не распознан (ожидается Садовод / ТЯК / Южные ворота)', u); });
      var mk = { value: mks.list.concat(mks.unknown).join(' / ') };
      var id = '';
      if (r.supplier_id) id = idSlug(r.supplier_id) || '';
      if (!id && ch && ch.name) id = ch.name;
      if (!id) {
        // Нет канала: одно имя на одном рынке бывает у разных точек (разный павильон / карточка каталога).
        // Стабильный id — slug из sadovodbazar.ru/supplier/<slug>, иначе имя + рынок + павильон.
        var srcBlob = (r.source || '') + ' ' + (r.other_links || '');
        var sm = srcBlob.match(/sadovodbazar\.ru\/supplier\/([^/\s?#]+)/i);
        if (sm) id = idSlug(sm[1]);
        if (!id) id = slug(name) + (mks.list.length ? '-' + slug(mks.list.join('-')) : '') + (r.pavilion ? '-' + slug(r.pavilion) : '');
      }
      if (!id) { rep.add('error', 'suppliers', r, name, 'supplier_id', 'bad_id', 'Не удалось получить id поставщика', name); return; }
      if (byId[id]) {
        rep.add('error', 'suppliers', r, id, 'supplier_id', 'duplicate', 'Дубль поставщика (тот же id/канал, что в строке ' + byId[id].line + ') — строка пропущена', name);
        return;
      }
      var nmk = normText(name) + '|' + normText(mk.value);
      if (nameMarket[nmk]) rep.add('warning', 'suppliers', r, id, 'supplier_name', 'duplicate_name', 'То же имя и рынок, что у «' + nameMarket[nmk] + '» — возможный дубль', name);
      else nameMarket[nmk] = id;
      var lk = parseLinks(r.other_links);
      lk.bad.forEach(function (b) { rep.add('warning', 'suppliers', r, id, 'other_links', 'bad_link', 'Не похоже на ссылку — пропущено', b); });
      var ver = false;
      if (truthy(r.verified || '')) ver = true;
      else if (!falsy(r.verified || '')) rep.add('warning', 'suppliers', r, id, 'verified', 'bad_value', 'Значение verified не «да»/«нет» — считаем «не проверен» (поставщик скрыт «до проверки»)', r.verified);
      var s = { id: id, name: name, markets: mks.list.concat(mks.unknown), pavilion: r.pavilion || '', category: r.category || '',
        channel: ch && ch.name || '', channelInvite: ch && ch.invite ? ch.url : '', links: lk.links, source: r.source || '',
        verified: ver, notes: r.notes || '', contacts: r.contacts || '', _vraw: String(r.verified || '').trim() };
      var fl = notesFlags(r.notes);
      if (fl.kind) s.kind = fl.kind;
      if (fl.placeUnclear) s.placeUnclear = true;
      if (fl.noMerge) s.noMerge = true;
      if (pavilionIsCoarse(r.pavilion)) { s.coarsePav = true; s.placeUnclear = true; }
      if (fl.otherPoint) s.otherPoint = true;
      if (fl.contra) s._contra = true;
      if (fl.conflict) s._kindConflict = fl.kinds.slice();
      if (opts.demo || truthy(r.is_demo || '')) s.demo = true;
      if (fl.conflict) rep.add('warning', 'suppliers', r, id, 'notes', 'kind_conflict', 'В notes стоят противоречащие пометки типа проверки: ' + fl.kinds.join(' + '), (r.notes || '').slice(0, 200));
      else if (ver && !fl.kind) rep.add('warning', 'suppliers', r, id, 'notes', 'kind_unknown', 'Тип проверки не определился (нет новой пометки и нет запасной фразы)', (r.notes || '').slice(0, 200));
      byId[id] = { line: r._line, s: s };
      list.push(s);
    });
    var map = {}; list.forEach(function (s) { map[s.id] = s; });
    return { list: list, map: map };
  }

  function buildProducts(recs, sup, rep, opts, statusMap) {
    var out = [], seen = {};
    recs.forEach(function (r) {
      var title = r.title || '';
      if (!title) { rep.add('error', 'products', r, r.supplier_id, 'title', 'empty_required', 'Пустое название товара — строка пропущена', ''); return; }
      var sid = r.supplier_id ? idSlug(r.supplier_id) : '';
      if (!sid && r.tg_channel) { var c0 = parseTgChannel(r.tg_channel); if (c0 && c0.name) sid = c0.name; }
      if (!sid) { rep.add('error', 'products', r, title, 'supplier_id', 'empty_required', 'Нет supplier_id — товар пропущен', ''); return; }
      if (!sup.map[sid] && sup.hidden && sup.hidden[sid]) { rep.add('info', 'products', r, title, 'supplier_id', 'supplier_hidden', 'Поставщик скрыт («' + sup.hidden[sid] + '») — товар не попал в витрину', sid); return; }
      if (!sup.map[sid] && sup.guideIds && sup.guideIds[sid]) { rep.add('info', 'products', r, title, 'supplier_id', 'supplier_guide', 'Поставщик вынесен в «Полезные каналы рынка» — товар не попал в витрину', sid); return; }
      if (!sup.map[sid]) { rep.add('error', 'products', r, title, 'supplier_id', 'unknown_supplier', 'Поставщика с таким supplier_id нет в таблице поставщиков — товар пропущен', r.supplier_id || sid); return; }
      var pm = parsePrice(r.price_min), px = parsePrice(r.price_max);
      if (pm.bad) rep.add('warning', 'products', r, title, 'price_min', 'bad_price', 'Цена не число — очищена', r.price_min);
      if (px.bad) rep.add('warning', 'products', r, title, 'price_max', 'bad_price', 'Цена не число — очищена', r.price_max);
      var a = pm.value, b = px.value;
      if (a != null && a <= 0) { rep.add('warning', 'products', r, title, 'price_min', 'bad_price', 'Цена должна быть больше 0 — очищена', r.price_min); a = null; }
      if (b != null && b <= 0) { rep.add('warning', 'products', r, title, 'price_max', 'bad_price', 'Цена должна быть больше 0 — очищена', r.price_max); b = null; }
      if (a == null && b != null) a = b;
      if (b == null && a != null) b = a;
      if (a != null && b != null && a > b) { rep.add('warning', 'products', r, title, 'price_min', 'price_swapped', 'price_min больше price_max — поменяли местами', a + ' > ' + b); var t = a; a = b; b = t; }
      if (a == null) rep.add('warning', 'products', r, title, 'price_min', 'no_price', 'Нет цены — будет «Цена по запросу»', '');
      if (a != null && b > 5e6) rep.add('warning', 'products', r, title, 'price_max', 'price_suspicious', 'Подозрительно большая цена', b);
      var group = r.product_group || '';
      if (!group) { group = slug(title); rep.add('warning', 'products', r, title, 'product_group', 'no_group', 'Нет product_group — товар не будет сравниваться с другими', ''); } else group = idSlug(group) || slug(title);
      var cat = r.category || '';
      if (!cat) rep.add('warning', 'products', r, title, 'category', 'empty_required', 'Нет категории', '');
      var photo = r.photo_url || '';
      if (photo && !validPhoto(photo)) { rep.add('warning', 'products', r, title, 'photo_url', 'bad_photo', 'Некорректная ссылка на фото — очищена', photo); photo = ''; }
      var post = '';
      if (r.tg_post) {
        var pp = parseTgPost(r.tg_post);
        if (!pp) rep.add('warning', 'products', r, title, 'tg_post', 'bad_tg_link', 'Некорректная ссылка на пост t.me/канал/номер — очищена', r.tg_post);
        else {
          post = pp.key;
          var sch = sup.map[sid].channel;
          if (pp.channel && sch && pp.channel !== sch) rep.add('warning', 'products', r, title, 'tg_post', 'channel_mismatch', 'Пост из другого канала, чем канал поставщика (' + sch + ')', r.tg_post);
        }
      }
      if (r.tg_channel) {
        var pc = parseTgChannel(r.tg_channel);
        if (!pc) rep.add('warning', 'products', r, title, 'tg_channel', 'bad_tg_link', 'Некорректная ссылка на канал — игнорируется (берётся канал поставщика)', r.tg_channel);
      }
      var mk = r.market ? normMarket(r.market, opts.aliases) : { value: '' };
      if (r.market && !mk.known) rep.add('warning', 'products', r, title, 'market', 'unknown_market', 'Рынок не распознан — берётся рынок поставщика', r.market);
      var dk = sid + '|' + group + '|' + normText(title);
      if (seen[dk]) { rep.add('error', 'products', r, title, 'title', 'duplicate', 'Дубль товара (тот же поставщик, группа и название, что в строке ' + seen[dk] + ') — пропущен', title); return; }
      seen[dk] = r._line;
      var alive = normAlive(r.post_alive), checked = r.post_checked_at || '';
      var st = post && statusMap && statusMap[post];
      if (st && alive === 'не проверено') { alive = st.alive; checked = st.checked; }
      var p = { group: group, title: title, category: cat, priceMin: a, priceMax: b, photo: photo,
        market: mk.known ? mk.value : '', pavilion: r.pavilion || '', supplierId: sid, post: post, alive: alive, checked: checked };
      if (opts.demo || truthy(r.is_demo || '')) p.demo = true;
      out.push(p);
    });
    return out;
  }

  // Подчищаем пустые поля, чтобы catalog.json был компактнее.
  function compact(o) {
    var r = {};
    Object.keys(o).forEach(function (k) {
      var v = o[k];
      if (v === '' || v == null || v === false || (Array.isArray(v) && !v.length)) return;
      r[k] = v;
    });
    return r;
  }

  /* input: {suppliers:[{records,header,demo}], products:[{records,header,demo}], statusMap}
   * Возвращает {catalog, issues, counts, stats} */

  /* Признаки из notes (scripts/verify_suppliers.py, apply).
   * Новые пометки (снимок 03.12.2026 v2) — главный источник типа:
   *   «verified: tg-пост <дата> (канал точки)» → telegram, «активен в Telegram»;
   *   «verified: tg-пост <дата> (витрина @канал)» → showcase, «найден в общей витрине» (самая слабая проверка);
   *   «verified: каталог <дата>» → catalog, «из каталога рынка».
   * Старые фразы («Последний пост в превью», «Карточка sadovodbazar.ru…», «Синхронизация каталога…»)
   * — запасное правило только если новой пометки нет. «другой точке» сама по себе тип не задаёт,
   * если уже есть новая пометка.
   * «место уточняйте» — «источники расходятся»; «канал другой точки» — отдельная пометка.
   * «не склеивать по павильону» — запись не участвует в склейке market+pavilion (только корпус/линия),
   * остаётся отдельной карточкой со своим id и плашкой «место уточняйте». */
  var RE_CONTRA = /контрафакт/i;
  var RE_NO_MERGE = /не склеивать по павильону/i;
  var RE_LAST_POST = /Последний пост в превью/i;
  var RE_OTHER_POINT = /Указанный Telegram, похоже, принадлежит другой точке/i;
  var RE_DIVERGE = /источники расходятся/i;
  var RE_CATALOG_CARD = /Карточка sadovodbazar\.ru открывалась/i;
  var RE_CATALOG_SYNC = /Синхронизация каталога sadovodbazar\.ru/i;
  var RE_NEW_MARK = /verified:\s*(tg-пост|каталог)\s+(\d{1,2}\.\d{1,2}\.\d{4})(?:\s*\(([^)]+)\))?/gi;
  var KIND_RANK = { telegram: 0, catalog: 1, showcase: 2 };
  function kindRank(k) { return KIND_RANK[k] != null ? KIND_RANK[k] : 9; }
  function kindFromNewMark(typ, paren) {
    typ = String(typ || '').toLowerCase();
    paren = String(paren || '');
    if (typ === 'каталог') return 'catalog';
    if (typ === 'tg-пост') return /витрина/i.test(paren) ? 'showcase' : 'telegram';
    return '';
  }
  function notesFlags(notes) {
    var n = String(notes || '');
    var otherPoint = RE_OTHER_POINT.test(n);
    var kinds = [];
    var seenK = {};
    var marks = [];
    var re = new RegExp(RE_NEW_MARK.source, 'gi');
    var m;
    while ((m = re.exec(n))) {
      var k = kindFromNewMark(m[1], m[3]);
      marks.push({ typ: m[1], date: m[2], paren: m[3] || '', kind: k });
      if (k && !seenK[k]) { seenK[k] = 1; kinds.push(k); }
    }
    var kind = '';
    var conflict = kinds.length > 1;
    if (kinds.length === 1) kind = kinds[0];
    else if (conflict) {
      kinds.sort(function (a, b) { return kindRank(a) - kindRank(b); });
      kind = kinds[0]; // лучший, но пометку о конфликте сохраняем
    } else {
      // запасное правило: старые фразы, если новой пометки нет
      if (otherPoint) kind = 'catalog';
      else if (RE_LAST_POST.test(n)) kind = 'telegram';
      else if (RE_CATALOG_CARD.test(n) || RE_CATALOG_SYNC.test(n)) kind = 'catalog';
    }
    return {
      contra: RE_CONTRA.test(n),
      kind: kind,
      kinds: kinds,
      conflict: conflict,
      marks: marks,
      noMerge: RE_NO_MERGE.test(n),
      placeUnclear: RE_DIVERGE.test(n) || RE_NO_MERGE.test(n),
      otherPoint: otherPoint
    };
  }

  function normPavilion(s) {
    s = normText(s).replace(/[·•]/g, ' ').replace(/[—–]/g, '-');
    // латиница, визуально совпадающая с кириллицей (2A-24 vs 2А-24)
    s = s.replace(/[aeopcyxkhbtm]/g, function (ch) {
      return ({ a: 'а', e: 'е', o: 'о', p: 'р', c: 'с', y: 'у', x: 'х', k: 'к', h: 'н', b: 'в', t: 'т', m: 'м' })[ch] || ch;
    });
    s = s.replace(/корпус/g, 'к').replace(/линия/g, 'л')
      .replace(/павильон/g, 'п').replace(/пав\./g, 'п ').replace(/\bпав\b/g, 'п')
      .replace(/сектор/g, 'с').replace(/\bряд\b/g, 'р');
    s = s.replace(/[.,;:]+/g, ' ').replace(/\s+/g, ' ').trim();
    return s;
  }
  // Грубый адрес: нет номера места — не склеиваем (кроме пустого pavilion, это «полезные каналы»).
  function hasUnspecifiedPlace(t) {
    return /не\s*указан|не\s*уточн[её]н/i.test(String(t || ''));
  }
  function hasStallNumber(raw) {
    var t = String(raw || '');
    if (hasUnspecifiedPlace(t)) return false;
    if (/(?:павильон|пав\.?|секци[яи]|место|магазин|контейнер)\s*(?:№\s*)?[0-9а-яa-zё]/i.test(t)) return true;
    var s = normPavilion(t);
    var b = '(?:^|[^а-я0-9])'; // \b не считает кириллицу словом
    if (new RegExp(b + 'п\\s*(?:№\\s*)?[0-9а-я]').test(s) && !/п\s*не\s*указан/.test(s)) return true;
    if (new RegExp(b + '[а-я][-–\\/]\\d').test(s)) return true;                 // а-65, к-37, д-47/1у
    if (new RegExp(b + '\\d{1,2}[а-я][а-я0-9]*[-–\\/]?\\d').test(s)) return true; // 2в-104, 2а-40а
    if (new RegExp(b + '\\d[-–]\\s*[а-я][-–]?\\d').test(s)) return true;         // 2-а-15, 2-з-90
    if (new RegExp(b + '\\d{1,3}\\s*[-–]\\s*\\d{1,4}').test(s)) return true;     // 18-128, 27-10, 23-113
    if (new RegExp(b + '[а-я]{1,4}\\d+[-–\\/]\\d').test(s)) return true;         // н15-81, а1-107, ст6-91
    if (new RegExp(b + '(?:анл|анк|вст|дтр)[-–]\\d').test(s)) return true;       // анк-27, вст-95
    return false;
  }
  function pavilionIsCoarse(raw) {
    var t = String(raw || '').trim();
    if (!t) return false; // пустой — в «Полезные каналы», не в карточки поставщиков
    if (hasUnspecifiedPlace(t)) return true;
    if (/бульвар|\bулиц|\bул\.|\bпроезд|\bпроспект|\bстр\.|\bдом\b/i.test(t)) return false;
    if (hasStallNumber(t)) return false;
    return true; // только корпус, линия или зона без номера места
  }
  function pointKey(s) {
    var pav = normPavilion(s.pavilion);
    if (!pav) return '';
    var mks = (s.markets || []).slice().sort();
    return mks.join('/') + '::' + pav;
  }
  function pointId(s) {
    var pav = normPavilion(s.pavilion);
    var mks = (s.markets || []).slice().sort().join('-');
    return 'stall-' + slug((mks + '-' + pav).replace(/\s+/g, '-'), true);
  }
  function collectChannels(s) {
    var out = [], seen = {};
    function add(ch) {
      if (!ch) return;
      var key = ch.invite ? ch.url : (ch.name || ch.url);
      if (!key || seen[key]) return;
      seen[key] = 1;
      out.push(ch.invite ? { invite: true, url: ch.url } : { name: ch.name, url: ch.url });
    }
    if (s.channel) add(parseTgChannel(s.channel));
    if (s.channelInvite) add(parseTgChannel(s.channelInvite));
    (s.links || []).forEach(function (l) { add(parseTgChannel(l.u)); });
    return out;
  }
  function mergeMemberGroup(members) {
    members = members.slice().sort(function (a, b) {
      var va = a.verified ? 0 : 1, vb = b.verified ? 0 : 1;
      if (va !== vb) return va - vb;
      var ka = kindRank(a.kind), kb = kindRank(b.kind);
      if (ka !== kb) return ka - kb;
      return String(a.name || '').localeCompare(String(b.name || ''), 'ru');
    });
    var primary = members[0];
    var names = [], seenN = {};
    members.forEach(function (m) {
      if (m.name && !seenN[normText(m.name)]) { seenN[normText(m.name)] = 1; names.push(m.name); }
    });
    var chans = [], seenC = {};
    members.forEach(function (m) {
      collectChannels(m).forEach(function (c) {
        var key = c.invite ? c.url : c.name;
        if (seenC[key]) return;
        seenC[key] = 1; chans.push(c);
      });
    });
    var links = [], seenL = {};
    members.forEach(function (m) {
      (m.links || []).forEach(function (l) {
        if (seenL[l.u]) return;
        var ch = parseTgChannel(l.u);
        if (ch && seenC[ch.invite ? ch.url : ch.name]) return;
        seenL[l.u] = 1; links.push(l);
      });
    });
    var cats = [], seenCat = {};
    members.forEach(function (m) {
      splitCategories(m.category).forEach(function (c) {
        if (!seenCat[normText(c)]) { seenCat[normText(c)] = 1; cats.push(c); }
      });
    });
    var markets = [], seenM = {};
    members.forEach(function (m) {
      (m.markets || []).forEach(function (x) { if (!seenM[x]) { seenM[x] = 1; markets.push(x); } });
    });
    var kind = '';
    members.forEach(function (m) {
      if (m.kind && (kind === '' || kindRank(m.kind) < kindRank(kind))) kind = m.kind;
    });
    var notes = members.map(function (m) { return m.notes; }).filter(Boolean).join('\n---\n');
    var sources = [];
    members.forEach(function (m) { if (m.source && sources.indexOf(m.source) < 0) sources.push(m.source); });
    var contacts = members.map(function (m) { return m.contacts; }).filter(Boolean).join('; ');
    var pavDisplay = members.map(function (m) { return m.pavilion || ''; }).sort(function (a, b) { return b.length - a.length; })[0] || '';
    return {
      id: pointId(primary),
      name: names[0] || primary.name,
      markets: markets,
      pavilion: pavDisplay,
      category: cats.join(', '),
      channel: (chans[0] && chans[0].name) || '',
      channelInvite: (chans[0] && chans[0].invite) ? chans[0].url : '',
      channels: chans,
      names: names,
      links: links,
      source: sources.join(' | '),
      verified: members.some(function (m) { return m.verified; }),
      notes: notes,
      contacts: contacts,
      kind: kind,
      placeUnclear: members.some(function (m) { return m.placeUnclear; }),
      otherPoint: members.some(function (m) { return m.otherPoint; }),
      _contra: members.some(function (m) { return m._contra; }),
      merged: members.length > 1,
      memberCount: members.length,
      memberIds: members.map(function (m) { return m.id; }),
      _vraw: members.map(function (m) { return m._vraw; }).filter(Boolean).join(',')
    };
  }
  function decorateSingle(s) {
    s.names = s.names || [s.name];
    s.channels = s.channels || collectChannels(s);
    s.memberIds = s.memberIds || [s.id];
    s.memberCount = s.memberCount || 1;
    return s;
  }
  function mergePoints(list, rep) {
    var guides = [], demos = [], groups = {}, groupOrder = [];
    var noMergeList = [];
    var notesSkip = 0, coarseExtra = 0, groupsBroken = 0;
    (function countBroken() {
      var before = {}, after = {};
      list.forEach(function (s) {
        if (s.demo || s.noMerge) return;
        if (!normPavilion(s.pavilion)) return;
        var k = pointKey(s);
        before[k] = (before[k] || 0) + 1;
        if (!s.coarsePav) after[k] = (after[k] || 0) + 1;
      });
      Object.keys(before).forEach(function (k) {
        if (before[k] >= 2 && (after[k] || 0) < 2) groupsBroken++;
      });
    })();
    list.forEach(function (s) {
      if (s.demo) { demos.push(decorateSingle(s)); return; }
      var pav = normPavilion(s.pavilion);
      if (!pav) { s.guide = true; guides.push(decorateSingle(s)); return; }
      // Не склеивать: пометка в notes или грубый адрес (только корпус/линия / «не указан»).
      if (s.noMerge || s.coarsePav) {
        s.placeUnclear = true;
        if (s.noMerge) notesSkip++;
        else coarseExtra++;
        noMergeList.push(decorateSingle(s));
        return;
      }
      var k = pointKey(s);
      if (!groups[k]) { groups[k] = []; groupOrder.push(k); }
      groups[k].push(s);
    });
    var out = demos.concat(noMergeList), map = {};
    out.forEach(function (s) { map[s.id] = s; });
    var nGroups = 0, nRows = 0, nCards = 0, examples = [];
    var seenId = {};
    groupOrder.forEach(function (k) {
      var mem = groups[k];
      if (mem.length === 1) {
        var one = decorateSingle(mem[0]);
        out.push(one);
        map[one.id] = one;
        return;
      }
      nGroups++;
      nRows += mem.length;
      var card = mergeMemberGroup(mem);
      nCards++;
      if (seenId[card.id]) {
        rep.add('error', 'suppliers', null, card.id, 'supplier_id', 'merged_id_collision', 'Столкновение стабильного id склейки', k);
        card.id = card.id + '-' + slug(card.name || 'x', true);
      }
      seenId[card.id] = 1;
      if (examples.length < 5) {
        examples.push({
          key: k, id: card.id, pavilion: card.pavilion, markets: card.markets.slice(),
          names: card.names.slice(), channels: card.channels.map(function (c) { return c.name || c.url; }),
          kind: card.kind, rows: mem.length, contra: !!card._contra, verified: !!card.verified
        });
      }
      rep.add('info', 'suppliers', null, card.id, 'pavilion', 'merged_point',
        'Склеены ' + mem.length + ' записей в одну точку «' + card.pavilion + '»: ' + card.names.join(', '), k);
      out.push(card);
      map[card.id] = card;
      mem.forEach(function (m) { map[m.id] = card; });
    });
    return {
      list: out, map: map, guides: guides,
      stats: { mergeGroups: nGroups, mergeRows: nRows, mergeCards: nCards, noMerge: noMergeList.length, noMergeNotes: notesSkip, coarseExtra: coarseExtra, groupsBroken: groupsBroken, guidesRaw: guides.length, examples: examples }
    };
  }

  function buildCatalog(input) {
    var opts = input.options || {};
    var rep = makeReporter();
    var sRecs = [], pRecs = [];
    (input.suppliers || []).forEach(function (t) {
      checkColumns(t, ['supplier_name'], 'suppliers', rep);
      t.records.forEach(function (r) { r._demo = !!t.demo; sRecs.push(r); });
    });
    (input.products || []).forEach(function (t) {
      checkColumns(t, ['title', 'supplier_id'], 'products', rep);
      t.records.forEach(function (r) { r._demo = !!t.demo; pRecs.push(r); });
    });
    var legacy = false;
    // Режим «одна таблица»: поставщиков отдельно нет — берём их из строк товаров.
    if (!sRecs.length && pRecs.length) {
      legacy = true;
      var seenS = {};
      pRecs.forEach(function (r) {
        if (!r.supplier_name) return;
        var key = r.supplier_id || r.tg_channel || r.supplier_name;
        if (seenS[key]) return; seenS[key] = 1;
        sRecs.push({ _line: r._line, _demo: r._demo, supplier_id: r.supplier_id, supplier_name: r.supplier_name, market: r.market, pavilion: r.pavilion, tg_channel: r.tg_channel, contacts: r.contacts, is_demo: r.is_demo });
      });
      rep.add('warning', 'suppliers', null, '', '', 'legacy_single_table', 'Таблицы поставщиков нет — поставщики собраны из строк товаров', '');
    }
    // Демо-флаг на уровне файла
    var demoSup = sRecs.filter(function (r) { return r._demo; }), realSup = sRecs.filter(function (r) { return !r._demo; });
    var sup = buildSuppliers(realSup, rep, { aliases: opts.aliases });
    var supDemo = buildSuppliers(demoSup, rep, { demo: true, aliases: opts.aliases });
    // Демо-поставщиков добавляем после «настоящих»; конфликты id — настоящий побеждает, о конфликте сообщаем
    supDemo.list.forEach(function (s) {
      if (sup.map[s.id]) { rep.add('warning', 'suppliers', null, s.id, 'supplier_id', 'demo_conflict', 'Демо-поставщик с id, который уже есть среди настоящих — демо пропущен', s.name); return; }
      sup.list.push(s); sup.map[s.id] = s;
    });
    // Склейка точек по рынку+павильону; записи без павильона — «полезные каналы», не в список поставщиков.
    var rawKind = { telegram: 0, catalog: 0, showcase: 0, unknown: 0 };
    var unknownKind = [], kindConflicts = [];
    var placeRaw = { divergeAll: 0, divergeYes: 0, otherAll: 0, otherYes: 0 };
    sup.list.forEach(function (s) {
      if (s.demo) return;
      if (s._kindConflict) kindConflicts.push({ id: s.id, name: s.name, kinds: s._kindConflict.slice(), pavilion: s.pavilion || '' });
      if (s.placeUnclear) { placeRaw.divergeAll++; if (s.verified) placeRaw.divergeYes++; }
      if (s.otherPoint) { placeRaw.otherAll++; if (s.verified) placeRaw.otherYes++; }
      if (s.verified) {
        if (s.kind === 'telegram' || s.kind === 'catalog' || s.kind === 'showcase') rawKind[s.kind]++;
        else { rawKind.unknown++; unknownKind.push({ id: s.id, name: s.name, pavilion: s.pavilion || '', notes: String(s.notes || '').slice(0, 220) }); }
      }
    });
    var realBuilt = sup.list.filter(function (x) { return !x.demo; }).length;
    var mergedPack = mergePoints(sup.list, rep);
    var mergeStats = mergedPack.stats;
    sup.list = mergedPack.list;
    sup.map = mergedPack.map;
    var guideRaw = mergedPack.guides;

    // ---- видимость: ручной список скрытых + контрафакт (вся склейка) + verified ≠ «да» (только точки) ----
    var matchKey = function (x) { return normText(x).replace(/[^a-zа-я0-9]+/g, ''); };
    var manual = (input.hidden || []).map(function (h, i) {
      return { name: matchKey(h.supplier_name), ch: (parseTgChannel(h.tg_channel) || {}).name || '', id: h.supplier_id ? idSlug(h.supplier_id) : '',
        reason: h.reason || 'скрыт вручную', raw: h.supplier_name || h.tg_channel || h.supplier_id || '', line: h._line || i + 2, hit: 0 };
    });
    var unverReason = opts.unverifiedReason || 'до проверки';
    var contraReason = opts.contraReason || 'контрафакт';
    var visible = [], hiddenList = [], hiddenIds = {}, verifiedOther = {};
    function manualMatch(s) {
      var names = (s.names || [s.name]).map(matchKey);
      var chans = (s.channels || []).map(function (c) { return c.name || ''; }).concat([s.channel || '']);
      var ids = (s.memberIds || [s.id]);
      var hit = null;
      manual.forEach(function (m) {
        var ok = (m.name && names.indexOf(m.name) >= 0) || (m.ch && chans.indexOf(m.ch) >= 0) || (m.id && ids.indexOf(m.id) >= 0);
        if (ok) { m.hit++; if (!hit) hit = m; }
      });
      return hit;
    }
    function hideCard(s, reason, manualHit, skipUnverified) {
      var why = '';
      if (s.demo) return why;
      var mh = manualHit;
      if (mh === undefined) mh = manualMatch(s);
      if (mh) why = mh.reason;
      else if (s._contra) why = contraReason;
      else if (!skipUnverified && !s.verified) why = unverReason;
      var vr = s._vraw; if (vr && !truthy(vr) && !falsy(vr)) verifiedOther[vr] = (verifiedOther[vr] || 0) + 1;
      return why;
    }
    function isManualReason(reason) { return reason && reason !== contraReason && reason !== unverReason; }
    sup.list.forEach(function (s) {
      var reason = hideCard(s);
      var hadContra = !!s._contra;
      delete s._vraw; delete s._contra; delete s._kindConflict;
      if (reason) {
        hiddenList.push({ id: s.id, name: s.name, reason: reason, manual: isManualReason(reason), contra: hadContra, verified: s.verified, channel: s.channel, markets: s.markets, kind: s.kind || '', placeUnclear: !!s.placeUnclear, otherPoint: !!s.otherPoint, memberIds: s.memberIds || [s.id], memberCount: s.memberCount || 1, guide: !!s.guide, merged: !!s.merged });
        hiddenIds[s.id] = reason;
        (s.memberIds || []).forEach(function (id) { hiddenIds[id] = reason; });
      } else visible.push(s);
    });
    // Полезные каналы: скрываем только контрафакт и ручной список, непроверенных оставляем.
    var guidesVisible = [];
    guideRaw.forEach(function (s) {
      var reason = hideCard(s, undefined, undefined, true);
      var hadContra = !!s._contra;
      delete s._vraw; delete s._contra; delete s._kindConflict;
      if (reason) {
        hiddenList.push({ id: s.id, name: s.name, reason: reason, manual: isManualReason(reason), contra: hadContra, verified: s.verified, channel: s.channel, markets: s.markets, kind: s.kind || '', placeUnclear: !!s.placeUnclear, otherPoint: !!s.otherPoint, memberIds: s.memberIds || [s.id], memberCount: s.memberCount || 1, guide: true });
        hiddenIds[s.id] = reason;
      } else guidesVisible.push(s);
    });
    // hideCard calling manualMatch twice would double m.hit. Fix: reset and rematch once — see note below.
    manual.forEach(function (m) {
      if (!m.hit) rep.add('warning', 'hidden', { _line: m.line }, m.raw, 'supplier_name', 'hidden_not_found', 'Запись из списка скрытых не найдена среди поставщиков', m.raw);
      else rep.add('info', 'hidden', { _line: m.line }, m.raw, 'supplier_name', 'hidden_manual', 'Скрыт вручную («' + m.reason + '»), найдено записей: ' + m.hit, m.raw);
    });
    sup.list = visible; sup.map = {}; visible.forEach(function (s) {
      sup.map[s.id] = s;
      (s.memberIds || []).forEach(function (id) { sup.map[id] = s; });
    });
    sup.hidden = hiddenIds;
    sup.guides = guidesVisible;
    sup.guideIds = {};
    guidesVisible.forEach(function (g) { sup.guideIds[g.id] = 1; (g.memberIds || []).forEach(function (id) { sup.guideIds[id] = 1; }); });
    hiddenList.forEach(function (h) { if (!h.manual) rep.add('info', 'suppliers', null, h.id, 'verified', 'hidden_unverified', 'Скрыт: ' + h.reason, h.name); });

    var realP = pRecs.filter(function (r) { return !r._demo; }), demoP = pRecs.filter(function (r) { return r._demo; });
    var products = buildProducts(realP, sup, rep, { aliases: opts.aliases }, input.statusMap)
      .concat(buildProducts(demoP, sup, rep, { demo: true, aliases: opts.aliases }, input.statusMap));

    // Поставщики без товаров — это нормально (показываем в разделе «Поставщики»), но считаем.
    var withProducts = {}; products.forEach(function (p) { withProducts[p.supplierId] = 1; });
    var noProducts = sup.list.filter(function (s) { return !withProducts[s.id]; }).length;
    var catalog = {
      version: 1,
      generated_at: new Date().toISOString(),
      suppliers: sup.list.map(compact),
      guides: (sup.guides || []).map(compact),
      products: products.map(compact),
      hiddenSuppliers: hiddenList.map(function (h) { return { id: h.id, name: h.name, reason: h.reason }; }),
    };
    var counts = rep.counts;
    var hiddenByReason = {}; hiddenList.forEach(function (h) { hiddenByReason[h.reason] = (hiddenByReason[h.reason] || 0) + 1; });
    var hiddenRows = 0; hiddenList.forEach(function (h) { hiddenRows += h.memberCount || 1; });
    var marketCounts = {}; sup.list.forEach(function (s) { if (!s.demo) s.markets.forEach(function (m) { marketCounts[m] = (marketCounts[m] || 0) + 1; }); });
    var unknownMarkets = {}; rep.issues.forEach(function (i) { if (i.code === 'unknown_market') unknownMarkets[i.value] = (unknownMarkets[i.value] || 0) + 1; });
    var kindVisible = { telegram: 0, catalog: 0, showcase: 0, unknown: 0 };
    var place = { divergeAll: placeRaw.divergeAll, divergeYes: placeRaw.divergeYes, divergeVisible: 0, otherAll: placeRaw.otherAll, otherYes: placeRaw.otherYes, otherVisible: 0 };
    var contraFound = [];
    hiddenList.forEach(function (h) {
      if (h.contra) contraFound.push({ id: h.id, name: h.name, channel: h.channel, reason: h.reason, manual: h.manual, guide: !!h.guide, memberCount: h.memberCount || 1 });
    });
    var noMergeAll = 0, noMergeVisible = 0;
    // сырые строки (до склейки) с пометкой — из issues/флагов на исходных карточках: считаем по списку до скрытия через merge.stats + hidden
    sup.list.forEach(function (s) {
      if (s.demo) return;
      if (s.kind === 'telegram' || s.kind === 'catalog' || s.kind === 'showcase') kindVisible[s.kind]++;
      else kindVisible.unknown++;
      if (s.placeUnclear) place.divergeVisible++;
      if (s.otherPoint) place.otherVisible++;
      if (s.noMerge || s.coarsePav) noMergeVisible++;
    });
    noMergeAll = (mergeStats && mergeStats.noMerge) || 0;
    // скрытые no-merge тоже входят в «нашлась» цифра all (считается до hide в mergePoints, по всем реальным с пометкой)
    var stats = { importedSuppliers: realBuilt,
      hiddenSuppliers: hiddenList.length, hiddenRows: hiddenRows, hiddenByReason: hiddenByReason, hiddenList: hiddenList, marketCounts: marketCounts, unknownMarkets: unknownMarkets, verifiedOther: verifiedOther,
      kindYes: rawKind, kindVisible: kindVisible, place: place, contraFound: contraFound,
      unknownKind: unknownKind, kindConflicts: kindConflicts,
      merge: mergeStats, guides: (sup.guides || []).length, noMerge: { all: noMergeAll, visible: noMergeVisible, notes: (mergeStats && mergeStats.noMergeNotes) || 0, extra: (mergeStats && mergeStats.coarseExtra) || 0, groupsBroken: (mergeStats && mergeStats.groupsBroken) || 0 },
      suppliers: sup.list.length, products: products.length, suppliersWithoutProducts: noProducts,
      errors: counts.error || 0, warnings: counts.warning || 0, infos: counts.info || 0, legacy: legacy,
      inputSuppliers: sRecs.length, inputProducts: pRecs.length };
    return { catalog: catalog, issues: rep.issues, stats: stats };
  }

  return { MARKETS: MARKETS, SUPPLIER_COLS: SUPPLIER_COLS, PRODUCT_COLS: PRODUCT_COLS,
    parseCSV: parseCSV, toCsvUrl: toCsvUrl, slug: slug, idSlug: idSlug, normText: normText, normMarket: normMarket,
    parseTgChannel: parseTgChannel, parseTgPost: parseTgPost, parseLinks: parseLinks, isPhoneTelegram: isPhoneTelegram, normPavilion: normPavilion, pavilionIsCoarse: pavilionIsCoarse, hasStallNumber: hasStallNumber, kindRank: kindRank,
    normMarkets: normMarkets, splitCategories: splitCategories, parsePrice: parsePrice,
    normAlive: normAlive, truthy: truthy, notesFlags: notesFlags, buildCatalog: buildCatalog };
});
