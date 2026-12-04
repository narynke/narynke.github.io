/* data.js — загрузка каталога, модель данных и поиск (Fuse.js).
 * Порядок источников: Google-таблицы (CSV, если заданы в config.js) → data/catalog.json.
 * Fuse-индексы строятся ОДИН раз после загрузки; запросы кэшируются по словам. */
(function () {
  'use strict';
  var CFG = window.APP_CONFIG, Core = window.Core;
  var Data = window.Data = { ready: false, sourceInfo: {}, perf: {} };
  var perf = window.__perf = window.__perf || { marks: {}, searches: [] };
  function mark(n) { perf.marks[n] = Math.round(performance.now()); try { performance.mark('app:' + n); } catch (e) {} }
  Data.mark = mark;

  /* ---------- Fuse: CDN → локальная копия → простой поиск ---------- */
  function loadScript(src, sri) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.async = true;
      if (sri) { s.integrity = sri; s.crossOrigin = 'anonymous'; }
      s.onload = function () { res(); }; s.onerror = function () { rej(new Error('script ' + src)); };
      document.head.appendChild(s);
    });
  }
  // Тег <script> с CDN стоит в index.html (async). Здесь ждём его: готов → ок; ошибка/таймаут → локальная копия.
  Data.ensureFuse = function () {
    return new Promise(function (resolve) {
      var t0 = Date.now();
      (function wait() {
        if (window.Fuse) return resolve('cdn');
        if (window.__fuseFailed || Date.now() - t0 > CFG.FUSE_CDN_TIMEOUT_MS) {
          return loadScript(CFG.FUSE_LOCAL).then(function () { resolve(window.Fuse ? 'local' : 'none'); }, function () { resolve('none'); });
        }
        setTimeout(wait, 40);
      })();
    });
  };

  /* ---------- загрузка ---------- */
  function fetchText(url) {
    var ctl = ('AbortController' in window) ? new AbortController() : null;
    var timer = setTimeout(function () { ctl && ctl.abort(); }, CFG.FETCH_TIMEOUT_MS);
    return fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    }).finally(function () { clearTimeout(timer); });
  }
  function loadFromCsv() {
    var su = CFG.SUPPLIERS_CSV_URL, pu = CFG.PRODUCTS_CSV_URL;
    var jobs = [su ? fetchText(Core.toCsvUrl(su)) : Promise.resolve(null), pu ? fetchText(Core.toCsvUrl(pu)) : Promise.resolve(null)];
    // Ручной список скрытых поставщиков — тот же файл, что и при сборке (если его нет, просто пропускаем)
    jobs.push(fetchText(CFG.HIDDEN_CSV).catch(function () { return null; }));
    return Promise.all(jobs).then(function (t) {
      var hidden = t[2] ? Core.parseCSV(t[2]).records : [];
      var s = t[0] ? Core.parseCSV(t[0]) : null, p = t[1] ? Core.parseCSV(t[1]) : null;
      // защита от HTML-страницы входа вместо CSV
      [s, p].forEach(function (x) { if (x && x.header.indexOf('<!doctype html>') >= 0) throw new Error('not csv'); });
      var res = Core.buildCatalog({ suppliers: s ? [s] : [], products: p ? [p] : [], hidden: hidden,
        options: { aliases: CFG.MARKET_ALIASES, unverifiedReason: CFG.UNVERIFIED_HIDDEN_REASON, contraReason: CFG.CONTRA_HIDDEN_REASON } });
      if (!res.catalog.suppliers.length && !res.catalog.products.length) throw new Error('empty csv');
      res.catalog.import = { errors: res.stats.errors, warnings: res.stats.warnings, issues: res.issues.slice(0, 100) };
      return { catalog: res.catalog, info: { kind: 'csv', fallback: false } };
    });
  }
  function loadFromCatalog(fallback) {
    return fetchText(CFG.CATALOG_URL).then(function (t) {
      var c = JSON.parse(t); mark('json-parsed');
      return { catalog: c, info: { kind: 'catalog', fallback: !!fallback } };
    });
  }
  function loadFeed() {
    var url = CFG.FEED_URL || 'data/feed.json';
    return fetchText(url).then(function (t) {
      try { return JSON.parse(t); } catch (e) { return { items: [] }; }
    }).catch(function () { return { items: [] }; });
  }
  function attachFeed(feed) {
    feed = feed || { items: [] };
    Data.feedMeta = feed;
    Data.feedUpdatedAt = feed.updated_at || '';
    var items = (feed.items || []).slice();
    var bySup = {}, cats = {};
    items.forEach(function (it) {
      it.supplier = Data.supMap[it.supplierId] || null;
      if (it.category) cats[it.category] = (cats[it.category] || 0) + 1;
      (bySup[it.supplierId] = bySup[it.supplierId] || []).push(it);
      var s = Data.supMap[it.supplierId];
      if (s) {
        if (!s.lastPostAt || it.date > s.lastPostAt) s.lastPostAt = it.date;
        s.feedCount = (s.feedCount || 0) + 1;
      }
    });
    Data.feed = items;
    Data.feedBySupplier = bySup;
    // группы одинаковых товаров и контакт поставщика для «Написать»
    var groups = {}, contacts = {};
    items.forEach(function (it) {
      if (it.grp) {
        var g = groups[it.grp] || (groups[it.grp] = { id: it.grp, items: [], sups: {}, suppliers: 0, min: null });
        g.items.push(it);
        if (!g.sups[it.supplierId]) { g.sups[it.supplierId] = 1; g.suppliers++; }
        if (it.priceMin != null && (g.min == null || it.priceMin < g.min)) g.min = it.priceMin;
      }
      if (it.contact) { var c = contacts[it.supplierId] || (contacts[it.supplierId] = {}); c[it.contact] = (c[it.contact] || 0) + 1; }
    });
    Data.feedGroups = groups;
    Object.keys(contacts).forEach(function (sid) {
      var s = Data.supMap[sid]; if (!s) return;
      var best = Object.keys(contacts[sid]).sort(function (a, b) { return contacts[sid][b] - contacts[sid][a] || a.localeCompare(b); })[0];
      if (best) s.contact = best;
    });
    Data.feedCategories = Object.keys(cats).sort(function (a, b) { return a.localeCompare(b, 'ru'); });
    if (Data.feedCategories.length) {
      var seen = {};
      Data.categories.forEach(function (c) { seen[c] = 1; });
      Data.feedCategories.forEach(function (c) { if (!seen[c]) Data.categories.push(c); });
      Data.categories.sort(function (a, b) { return a.localeCompare(b, 'ru'); });
    }
  }
  Data.load = function () {
    var useCsv = CFG.SUPPLIERS_CSV_URL || CFG.PRODUCTS_CSV_URL;
    var p = useCsv ? loadFromCsv().catch(function (e) { console.warn('CSV не загрузился, берём каталог:', e.message); return loadFromCatalog(true); })
      : loadFromCatalog(false);
    return Promise.all([p, loadFeed()]).then(function (pair) {
      var r = pair[0], feed = pair[1];
      build(r.catalog);
      attachFeed(feed);
      Data.sourceInfo = r.info; Data.ready = true; mark('data-ready'); return Data;
    });
  };

  /* ---------- модель ---------- */
  function build(cat) {
    Data.catalog = cat;
    function firstSafeUrl(s) {
      var chans = s.channels || [];
      for (var i = 0; i < chans.length; i++) {
        var u = chans[i].url || (chans[i].name ? 'https://t.me/' + chans[i].name : '');
        if (u && !(Core.isPhoneTelegram && Core.isPhoneTelegram(u))) return u;
      }
      var u2 = s.channel ? 'https://t.me/' + s.channel : (s.channelInvite || '');
      if (u2 && Core.isPhoneTelegram && Core.isPhoneTelegram(u2)) return '';
      return u2;
    }
    var sups = cat.suppliers || [], i;
    var supMap = {};
    function prepSupplier(s) {
      s.names = s.names && s.names.length ? s.names : [s.name];
      s.channels = s.channels || [];
      s._n = Core.normText(s.names.join(' '));
      s.markets = s.markets || (s.market ? [s.market] : []);
      s._cats = Core.splitCategories(s.category);
      s._catsN = s._cats.map(Core.normText);
      s.count = 0;
      s.url = firstSafeUrl(s);
      return s;
    }
    sups.forEach(function (s) {
      prepSupplier(s);
      supMap[s.id] = s;
      (s.memberIds || []).forEach(function (id) { if (!supMap[id]) supMap[id] = s; });
    });
    var guides = (cat.guides || []).map(function (g) { return prepSupplier(g); });
    var guideMap = {};
    guides.forEach(function (g) { guideMap[g.id] = g; });
    var offers = [], groups = new Map(), markets = {}, cats = {};
    var prods = cat.products || [];
    for (i = 0; i < prods.length; i++) {
      var p = prods[i], s = supMap[p.supplierId];
      if (!s) continue;
      var o = { i: offers.length, group: p.group, title: p.title, category: p.category || '', priceMin: p.priceMin == null ? null : p.priceMin,
        priceMax: p.priceMax == null ? null : p.priceMax, photo: p.photo || '', markets: p.market ? [p.market] : s.markets, pavilion: p.pavilion || s.pavilion || '',
        sid: s.id, s: s, sname: s.name, post: p.post || '', alive: p.alive || 'не проверено', checked: p.checked || '', demo: !!(p.demo || s.demo) };
      o.postUrl = p.post ? 'https://t.me/' + p.post : '';
      o._t = Core.normText(o.title); o._c = Core.normText(o.category); o._s = s._n;
      offers.push(o); s.count++;
      var g = groups.get(o.group);
      if (!g) { g = { key: o.group, title: o.title, offers: [] }; groups.set(o.group, g); }
      g.offers.push(o);
      if (o.title.length < g.title.length) g.title = o.title;     // название группы — самое короткое
      o.markets.forEach(function (m) { markets[m] = (markets[m] || 0) + 1; });
      if (o.category) cats[o.category] = (cats[o.category] || 0) + 1;
    }
    var scats = {};
    sups.forEach(function (s) {
      s.markets.forEach(function (m) { markets[m] = markets[m] || 0; });
      s._cats.forEach(function (c) { scats[c] = (scats[c] || 0) + 1; });
    });
    Data.suppliers = sups; Data.supMap = supMap; Data.guides = guides; Data.guideMap = guideMap; Data.offers = offers; Data.groups = groups;
    var order = CFG.MARKET_ORDER || Core.MARKETS;
    Data.markets = Object.keys(markets).sort(function (a, b) { var x = order.indexOf(a), y = order.indexOf(b); return (x < 0 ? 9 : x) - (y < 0 ? 9 : y) || a.localeCompare(b, 'ru'); });
    var byRu = function (a, b) { return a.localeCompare(b, 'ru'); };
    Data.categories = Object.keys(cats).sort(byRu);            // категории товаров
    Data.supplierCategories = Object.keys(scats).sort(byRu);   // категории поставщиков (разобранный свободный текст)
    Data.hasDemo = offers.some(function (o) { return o.demo; }) || sups.some(function (s) { return s.demo; });
    Data.vocab = null; Data.vocabSup = null; Data.tokenCache = new Map();
    // обратная связь для supplier -> его товары
    Data.bySupplier = {};
    offers.forEach(function (o) { (Data.bySupplier[o.sid] = Data.bySupplier[o.sid] || []).push(o); });
  }

  /* ---------- поиск ----------
   * Индекс строится один раз: словарь всех слов (название, категория, имя поставщика) + обратный индекс «слово → товары».
   * Fuse ищет с опечатками по СЛОВАРЮ (тысячи коротких слов), а не по тысячам карточек — это на порядок быстрее на телефоне.
   * Запрос из нескольких слов: каждое слово должно найтись (И). Результаты по слову кэшируются. */
  var FUSE_OPTS = { includeScore: true, threshold: 0.34, ignoreLocation: true, minMatchCharLength: 2, ignoreFieldNorm: true };
  var WORD_SPLIT = /[\s,.;:!?()«»"'\/\\|+\-–—_#№%*]+/;
  function words(str) { return Core.normText(str).split(WORD_SPLIT).filter(function (w) { return w.length > 0; }); }
  function addWords(map, str, idx, field) {
    var ws = words(str);
    for (var i = 0; i < ws.length; i++) {
      var e = map.get(ws[i]);
      if (!e) { e = { w: ws[i], t: [], c: [], s: [] }; map.set(ws[i], e); }
      var arr = e[field]; if (arr[arr.length - 1] !== idx) arr.push(idx);
    }
  }
  function buildVocab(list, fields) {   // fields: [[свойство, 't'|'c'|'s'], ...]
    var map = new Map();
    for (var i = 0; i < list.length; i++) for (var f = 0; f < fields.length; f++) addWords(map, list[i][fields[f][0]], i, fields[f][1]);
    var arr = Array.from(map.values());
    return { entries: arr, fuse: window.Fuse ? new window.Fuse(arr, Object.assign({ keys: ['w'] }, FUSE_OPTS)) : null };
  }
  Data.buildIndex = function () {   // один раз после загрузки данных и Fuse
    Data.vocab = buildVocab(Data.offers, [['title', 't'], ['category', 'c'], ['sname', 's']]);
    mark('index-built');
  };
  var PEN = { t: 0, c: 0.12, s: 0.18 };    // слово из названия важнее слова из категории или имени поставщика
  function tokens(q) { return words(q).slice(0, 6); }
  Data.tokens = tokens;
  // Совпадения одного слова запроса → Map(индекс → оценка; меньше — лучше)
  function matchToken(tok, voc, cachePrefix) {
    var ck = cachePrefix + tok, hit = Data.tokenCache.get(ck);
    if (hit) return hit;
    var m = new Map(), hitsWords = [];
    if (tok.length <= 2 || !voc.fuse) {
      for (var i = 0; i < voc.entries.length; i++) if (voc.entries[i].w.indexOf(tok) >= 0) hitsWords.push({ item: voc.entries[i], score: 0.05 });
    } else hitsWords = voc.fuse.search(tok);
    for (var k = 0; k < hitsWords.length; k++) {
      var e = hitsWords[k].item, sc = hitsWords[k].score;
      ['t', 'c', 's'].forEach(function (f) {
        var arr = e[f]; if (!arr.length) return;
        var v = sc + PEN[f];
        for (var j = 0; j < arr.length; j++) { var cur = m.get(arr[j]); if (cur === undefined || v < cur) m.set(arr[j], v); }
      });
    }
    if (Data.tokenCache.size > 300) Data.tokenCache.clear();
    Data.tokenCache.set(ck, m);
    return m;
  }
  function intersect(toks, voc, prefix) {
    var res = null;
    toks.forEach(function (t) {
      var m = matchToken(t, voc, prefix);
      if (res === null) { res = new Map(m); return; }
      res.forEach(function (sc, k) { if (m.has(k)) res.set(k, sc + m.get(k)); else res.delete(k); });
    });
    return res;
  }
  // Результат: Map(индекс товара → оценка) или null, если запрос пустой.
  Data.searchOffers = function (q) {
    var toks = tokens(q);
    return toks.length ? intersect(toks, Data.vocab, 'o:') : null;
  };
  Data.searchSuppliers = function (q) {
    var toks = tokens(q);
    if (!toks.length) return null;
    if (!Data.vocabSup) {
      Data.suppliers.forEach(function (x) { x._cn = x._catsN.join(' '); var ch = (x.channels || []).map(function (c) { return c.name || ''; }).concat([x.channel || '']).join(' '); x._ch = Core.normText(ch).replace(/_/g, ' '); });
      Data.vocabSup = buildVocab(Data.suppliers, [['_n', 't'], ['_cn', 'c'], ['_ch', 's']]);
    }
    return intersect(toks, Data.vocabSup, 's:');
  };
})();
