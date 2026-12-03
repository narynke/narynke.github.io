/* app.js — интерфейс: маршруты (#/…), состояние в URL, фильтры, сравнение цен, постраничная подгрузка. */
(function () {
  'use strict';
  var S = window.STRINGS, CFG = window.APP_CONFIG, Data = window.Data, Core = window.Core;
  var perf = window.__perf;
  Data.mark('app-start');

  /* ---------- утилиты ---------- */
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(str, vars) { return String(str).replace(/\{([^}]+)\}/g, function (m, k) { return vars && vars[k] !== undefined ? vars[k] : m; }); }
  function plural(n, forms) { var a = Math.abs(n) % 100, b = a % 10, i = (a > 10 && a < 20) ? 2 : b > 1 && b < 5 ? 1 : b === 1 ? 0 : 2; return fmt(forms[i], { N: n.toLocaleString('ru-RU') }); }
  function money(n) { return Number(n).toLocaleString('ru-RU'); }
  function priceText(min, max) {
    if (min == null && max == null) return S.card.priceOnRequest;
    if (min == null) min = max; if (max == null) max = min;
    if (min === max) return fmt(S.card.priceSingle, { 'цена': money(min) });
    return fmt(S.card.priceRange, { 'мин. цена': money(min), 'макс. цена': money(max) });
  }
  function dateText(iso) { var d = new Date(iso); return isNaN(d) ? String(iso) : d.toLocaleDateString('ru-RU'); }
  function safeUrl(u) { return /^https?:\/\//i.test(u) ? u : ''; }
  function marketClass(m) { return m === 'Садовод' ? 'm-sad' : m === 'ТЯК' ? 'm-tyak' : m === 'Южные ворота' ? 'm-yug' : 'm-other'; }
  function debounce(fn, ms) { var t; return function () { var a = arguments, c = this; clearTimeout(t); t = setTimeout(function () { fn.apply(c, a); }, ms); }; }
  function toast(msg) { var el = $('toast'); el.textContent = msg; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { el.hidden = true; }, 3500); }

  /* ---------- состояние в URL ---------- */
  var PKEYS = ['q', 'market', 'cat', 'min', 'max', 'sup', 'group', 'alive', 'sort', 'view', 'kind', 'period', 'opt'];
  var SKEYS = ['q', 'market', 'cat', 'kind'];
  function parseHash() {
    var h = location.hash.replace(/^#/, '') || '/';
    var qi = h.indexOf('?'), path = qi < 0 ? h : h.slice(0, qi), qs = qi < 0 ? '' : h.slice(qi + 1);
    var params = new URLSearchParams(qs), st = { route: 'home', id: '' };
    PKEYS.forEach(function (k) { st[k] = params.get(k) || ''; });
    var m;
    if ((m = path.match(/^\/supplier\/(.+)$/))) { st.route = 'supplier'; try { st.id = decodeURIComponent(m[1]); } catch (e) { st.id = m[1]; } }
    else if (/^\/suppliers\/?$/.test(path)) st.route = 'suppliers';
    else if (/^\/channels\/?$/.test(path)) st.route = 'channels';
    else if (/^\/data\/?$/.test(path)) st.route = 'data';
    else if (/^\/fav\/?$/.test(path)) st.route = 'fav';
    else if (/^\/route\/?$/.test(path)) st.route = 'route';
    else if (!/^\/?$/.test(path)) st.route = 'notfound';
    if (st.view !== 'offers') st.view = '';
    if (st.alive !== '1') st.alive = '';
    if (st.opt !== '1') st.opt = '';
    if (st.period !== '24h' && st.period !== 'today' && st.period !== '3d' && st.period !== '7d' && st.period !== 'all') st.period = st.period || '24h';
    if (st.period === 'today') st.period = '24h';
    if (st.kind !== 'telegram' && st.kind !== 'catalog' && st.kind !== 'showcase') st.kind = '';
    return st;
  }
  function buildHash(st) {
    if (st.route === 'supplier') return '#/supplier/' + encodeURIComponent(st.id);
    if (st.route === 'channels') return '#/channels';
    if (st.route === 'data') return '#/data';
    if (st.route === 'fav') return '#/fav';
    if (st.route === 'route') return '#/route';
    var keys = st.route === 'suppliers' ? SKEYS : PKEYS, p = new URLSearchParams();
    keys.forEach(function (k) { if (st[k] && !(k === 'period' && st[k] === '24h')) p.set(k, st[k]); });
    var qs = p.toString().replace(/\+/g, '%20');
    return (st.route === 'suppliers' ? '#/suppliers' : '#/') + (qs ? '?' + qs : '');
  }
  var state = parseHash(), navDepth = 0, forwardNav = false;
  function setState(patch, replace) {
    var next = Object.assign({}, state, patch), h = buildHash(next);
    if (h === location.hash || (h === '#/' && !location.hash)) return;
    if (replace) { history.replaceState(history.state, '', h); onRoute(true); }
    else { navDepth++; forwardNav = true; location.hash = h; }
  }

  /* ---------- запросы к данным ---------- */
  function sortOffers(a, b) {
    if (a.priceMin == null || b.priceMin == null) return (a.priceMin == null) - (b.priceMin == null);
    return a.priceMin - b.priceMin || (a.priceMax || 0) - (b.priceMax || 0) || a.sname.localeCompare(b.sname, 'ru');
  }
  function queryProducts(st) {
    var t0 = performance.now();
    var scores = st.q ? Data.searchOffers(st.q) : null;
    var minP = st.min !== '' ? +st.min : null, maxP = st.max !== '' ? +st.max : null;
    var map = new Map(), nOffers = 0, sups = new Set(), offers = Data.offers;
    for (var i = 0; i < offers.length; i++) {
      var o = offers[i];
      if (scores && !scores.has(i)) continue;
      if (st.market && o.markets.indexOf(st.market) < 0) continue;
      if (st.cat && o.category !== st.cat) continue;
      if (st.sup && o.sid !== st.sup) continue;
      if (st.group && o.group !== st.group) continue;
      if (st.alive && o.alive !== 'да') continue;
      if (st.kind && o.s.kind !== st.kind) continue;
      if (minP != null || maxP != null) {
        if (o.priceMin == null) continue;
        if (minP != null && o.priceMax < minP) continue;
        if (maxP != null && o.priceMin > maxP) continue;
      }
      var g = map.get(o.group);
      if (!g) { g = { key: o.group, offers: [], score: 9 }; map.set(o.group, g); }
      g.offers.push(o); nOffers++; sups.add(o.sid);
      if (scores) { var sc = scores.get(i); if (sc < g.score) g.score = sc; }
    }
    var groups = [];
    map.forEach(function (g) {
      g.offers.sort(sortOffers);
      var priced = g.offers.filter(function (o) { return o.priceMin != null; });
      g.min = priced.length ? priced[0].priceMin : null;
      g.max = priced.length ? Math.max.apply(null, priced.map(function (o) { return o.priceMax; })) : null;
      g.lastMin = priced.length ? priced[priced.length - 1].priceMin : null;
      g.spread = priced.length > 1 ? g.lastMin - g.min : 0;
      g.title = Data.groups.get(g.key).title;
      g.markets = []; g.offers.forEach(function (o) { o.markets.forEach(function (m) { if (g.markets.indexOf(m) < 0) g.markets.push(m); }); });
      groups.push(g);
    });
    var sort = st.sort || (st.q ? 'rel' : 'many');
    var big = 1e12;
    groups.sort(function (a, b) {
      if (sort === 'rel') return a.score - b.score || (a.min == null) - (b.min == null) || a.min - b.min;
      if (sort === 'many') return b.offers.length - a.offers.length || (a.min == null ? big : a.min) - (b.min == null ? big : b.min);
      if (sort === 'desc') return (b.min == null ? -1 : b.min) - (a.min == null ? -1 : a.min);
      if (sort === 'spread') return b.spread - a.spread || (a.min == null ? big : a.min) - (b.min == null ? big : b.min);
      return (a.min == null ? big : a.min) - (b.min == null ? big : b.min);
    });
    var res = { groups: groups, nOffers: nOffers, nSuppliers: sups.size, sort: sort, scores: scores };
    if (st.view === 'offers') {
      var flat = [];
      groups.forEach(function (g) { g.offers.forEach(function (o) { flat.push({ o: o, g: g }); }); });
      if (sort === 'rel') flat.sort(function (a, b) { return scores.get(a.o.i) - scores.get(b.o.i) || sortOffers(a.o, b.o); });
      else if (sort === 'asc') flat.sort(function (a, b) { return sortOffers(a.o, b.o); });
      else if (sort === 'many') { /* порядок групп уже задан */ }
      else if (sort === 'desc') flat.sort(function (a, b) { return (b.o.priceMin == null ? -1 : b.o.priceMin) - (a.o.priceMin == null ? -1 : a.o.priceMin); });
      res.flat = flat;
    }
    res.ms = Math.round((performance.now() - t0) * 10) / 10;
    return res;
  }
  function querySuppliers(st) {
    var scores = st.q ? Data.searchSuppliers(st.q) : null, out = [];
    Data.suppliers.forEach(function (s, i) {
      if (scores && !scores.has(i)) return;
      if (s.demo && !CFG.SHOW_DEMO_SUPPLIERS_IN_LIST) return;
      if (st.market && s.markets.indexOf(st.market) < 0) return;
      if (st.cat && s._cats.indexOf(st.cat) < 0) return;
      if (st.kind && s.kind !== st.kind) return;
      out.push({ s: s, score: scores ? scores.get(i) : 0 });
    });
    out.sort(function (a, b) { return a.score - b.score || kindRank(a.s) - kindRank(b.s) || (b.s.count > 0) - (a.s.count > 0) || a.s.name.localeCompare(b.s.name, 'ru'); });
    return out;
  }

  /* ---------- шаблоны ---------- */
  function marketBadge(list) { return (list || []).map(function (m) { return '<span class="market ' + marketClass(m) + '"><i></i>' + esc(m) + '</span>'; }).join(''); }
  function demoBadge(x) { return x ? '<span class="tag tag--demo" title="' + esc(S.card.demoHint) + '">' + esc(S.card.demo) + '</span>' : ''; }
  function verifiedBadge(v) { return v ? '<span class="tag tag--ok"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' + esc(S.supplier.verified) + '</span>'
    : '<span class="tag tag--muted">' + esc(S.supplier.notVerified) + '</span>'; }
  function kindRank(s) {
    var k = s && s.kind;
    if (Core.kindRank) return Core.kindRank(k);
    return k === 'telegram' ? 0 : k === 'catalog' ? 1 : k === 'showcase' ? 2 : 3;
  }
  function kindLabel(k) {
    if (k === 'telegram') return S.filters.kindTelegram;
    if (k === 'catalog') return S.filters.kindCatalog;
    if (k === 'showcase') return S.filters.kindShowcase;
    return '';
  }
  function kindOptions() {
    return [['', S.filters.allKinds], ['telegram', S.filters.kindTelegram], ['catalog', S.filters.kindCatalog], ['showcase', S.filters.kindShowcase]];
  }
  function kindBadge(s) {
    if (s.kind === 'telegram') return '<span class="tag tag--tg" title="' + esc(S.supplier.kindTelegramHint) + '">' + esc(S.supplier.kindTelegram) + '</span>';
    if (s.kind === 'catalog') return '<span class="tag tag--cat" title="' + esc(S.supplier.kindCatalogHint) + '">' + esc(S.supplier.kindCatalog) + '</span>';
    if (s.kind === 'showcase') return '<span class="tag tag--show" title="' + esc(S.supplier.kindShowcaseHint) + '">' + esc(S.supplier.kindShowcase) + '</span>';
    return '';
  }
  function isSafeHttp(u) {
    if (!/^https?:\/\//i.test(u || '')) return false;
    if (Core.isPhoneTelegram && Core.isPhoneTelegram(u)) return false;
    return true;
  }
  function channelButtons(s, cls) {
    cls = cls || 'btn btn--ghost btn--sm';
    var chans = (s.channels && s.channels.length) ? s.channels : (s.url ? [{ url: s.url, name: s.channel }] : []);
    return chans.map(function (c) {
      var u = c.url || (c.name ? 'https://t.me/' + c.name : '');
      if (!isSafeHttp(u)) return '';
      var label = c.name ? '@' + c.name : (S.guides && S.guides.open) || S.buttons.openChannel;
      return '<a class="' + cls + '" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '</a>';
    }).join('');
  }
  function placeBadges(s) {
    var h = '';
    if (s.placeUnclear) h += '<span class="tag tag--place" title="' + esc(S.supplier.placeUnclearHint) + '">' + esc(S.supplier.placeUnclear) + '</span>';
    if (s.otherPoint) h += '<span class="tag tag--other" title="' + esc(S.supplier.otherPointHint) + '">' + esc(S.supplier.otherPoint) + '</span>';
    return h;
  }
  function aliveBadge(o) {
    if (o.alive === 'да') return '<span class="st st--ok" title="' + esc(S.post.alive) + '"><b aria-hidden="true">●</b> ' + esc(o.checked ? fmt(S.post.aliveChecked, { 'дата': dateText(o.checked) }) : S.post.alive) + '</span>';
    if (o.alive === 'нет') return '<span class="st st--bad"><b aria-hidden="true">✕</b> ' + esc(S.post.dead) + '</span>';
    return '<span class="st st--unk"><b aria-hidden="true">?</b> ' + esc(S.post.unknown) + '</span>';
  }
  function photoHtml(o) {
    if (!o.photo) return '<div class="photo nophoto" aria-hidden="true"></div>';
    return '<div class="photo"><img class="js-photo" src="' + esc(o.photo) + '" alt="" loading="lazy" decoding="async" width="96" height="96"></div>';
  }
  function offerCard(o, ctx) {
    ctx = ctx || {};
    var g = ctx.g, badges = '', diff = '';
    if (g && g.offers.length > 1 && g.min != null && g.min < g.lastMin && o.priceMin != null) {
      if (o.priceMin === g.min) badges += '<span class="tag tag--cheap">' + esc(S.card.cheapest) + '</span>';
      else if (o.priceMin === g.lastMin) badges += '<span class="tag tag--rich">' + esc(S.card.priciest) + '</span>';
      if (o.priceMin > g.min) diff = '<span class="diff">' + esc(fmt(S.card.diff, { N: money(o.priceMin - g.min) })) + '</span>';
    }
    var channel = o.s.url;
    var actions = '';
    if (o.postUrl) actions += '<a class="btn btn--primary' + (o.alive === 'нет' ? ' btn--dim' : '') + '" href="' + esc(o.postUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(S.buttons.openPost) + '</a>';
    if (channel) actions += '<a class="btn btn--ghost" href="' + esc(channel) + '" target="_blank" rel="noopener noreferrer">' + esc(S.buttons.openChannel) + '</a>';
    var cmp = '';
    if (ctx.compare) { var gg = Data.groups.get(o.group); if (gg && gg.offers.length > 1) cmp = '<a class="link" href="#/?group=' + encodeURIComponent(o.group) + '">' + esc(fmt(S.buttons.compare, { N: gg.offers.length })) + '</a>'; }
    return '<article class="card' + (o.alive === 'нет' ? ' card--dead' : '') + '">' + photoHtml(o) +
      '<div class="card__body"><h3 class="card__title">' + esc(o.title) + '</h3>' +
      '<div class="price">' + esc(priceText(o.priceMin, o.priceMax)) + '</div>' +
      '<div class="tags">' + badges + demoBadge(o.demo) + diff + '</div>' +
      '<div class="meta"><a class="supplier" href="#/supplier/' + encodeURIComponent(o.sid) + '">' + esc(o.sname) + '</a> ' + (o.s.verified ? '<span class="vmark" title="' + esc(S.supplier.verified) + '">✓</span>' : '') + '</div>' +
      '<div class="meta meta--loc">' + marketBadge(o.markets) + '<span>' + esc(o.pavilion || S.card.noPavilion) + '</span></div>' +
      (placeBadges(o.s) ? '<div class="tags">' + placeBadges(o.s) + '</div>' : '') +
      '<div class="meta">' + aliveBadge(o) + '</div>' +
      (o.alive === 'нет' ? '<div class="hint">' + esc(S.post.deadHint) + '</div>' : '') + '</div>' +
      (actions ? '<div class="card__actions">' + actions + '</div>' : '') + (cmp ? '<div class="card__more">' + cmp + '</div>' : '') + '</article>';
  }
  function groupBlock(g, full) {
    if (g.offers.length === 1) return '<div class="single">' + offerCard(g.offers[0], { g: g, compare: true }) + '</div>';
    var head = '<header class="group__head"><h2 class="group__title">' + esc(g.title) + '</h2>' +
      '<div class="group__range">' + esc(priceText(g.min, g.max)) + '</div>' +
      '<div class="group__meta">' + esc(plural(g.offers.length, S.card.suppliers)) + (g.markets.length ? ' · ' + esc(g.markets.join(', ')) : '') +
      (g.spread > 0 ? ' · ' + esc(fmt(S.card.spread, { N: money(g.spread) })) : '') + '</div></header>';
    var lim = full ? g.offers.length : (CFG.GROUP_PREVIEW || 5), shown = g.offers.slice(0, lim);
    var rest = g.offers.length - shown.length;
    return '<section class="group" data-group="' + esc(g.key) + '">' + head + shown.map(function (o) { return offerCard(o, { g: g }); }).join('') +
      (rest > 0 ? '<button class="btn btn--ghost" type="button" data-expand="' + esc(g.key) + '">' + esc(S.buttons.more) + ' (' + rest + ')</button>' : '') + '</section>';
  }
  function supplierCard(s) {
    var cats = s._cats.slice(0, 3).map(function (c) { return '<span class="chip chip--sm">' + esc(c) + '</span>'; }).join('');
    var aliases = (s.names && s.names.length > 1) ? '<p class="scard__aka">' + esc(fmt(S.supplier.alsoNamed, { 'имена': s.names.slice(1).join(', ') })) + '</p>' : '';
    var chBtns = channelButtons(s);
    var merged = s.merged ? '<span class="tag tag--merged" title="' + esc(fmt(S.supplier.mergedHint, { N: s.memberCount || s.names.length })) + '">' + esc(fmt(S.supplier.mergedHint, { N: s.memberCount || s.names.length })) + '</span>' : '';
    return '<article class="scard' + (s.merged ? ' scard--merged' : '') + '"><h3 class="scard__name"><a class="stretch" href="#/supplier/' + encodeURIComponent(s.id) + '">' + esc(s.name) + '</a></h3>' +
      aliases +
      '<div class="tags">' + kindBadge(s) + verifiedBadge(s.verified) + demoBadge(s.demo) + placeBadges(s) + merged + '</div>' +
      '<div class="meta meta--loc">' + marketBadge(s.markets) + '<span>' + esc(s.pavilion || S.card.noPavilion) + '</span></div>' +
      (cats ? '<div class="chips chips--wrap">' + cats + '</div>' : '') +
      (s.lastPostAt ? '<div class="meta">' + esc(FeedUI.activeAgo(s.lastPostAt, S)) + '</div>' : '') +
      '<div class="scard__foot"><span>' + esc(s.feedCount ? (s.feedCount + ' в ленте') : (s.count ? plural(s.count, S.supplier.productsCount) : S.supplier.noProducts)) + '</span>' +
      '<button type="button" class="favbtn favbtn--txt' + (FeedUI.hasSup(s.id) ? ' on' : '') + '" data-fav-sup="' + esc(s.id) + '">♡</button>' +
      (chBtns ? '<div class="scard__chans">' + chBtns + '</div>' : '') + '</div></article>';
  }
  // Текст → HTML со ссылками: URL, @ники (t.me), телефоны (tel:). Один проход по уже экранированному тексту.
  function linkify(text, phones) {
    var re = /(https?:\/\/[^\s<]+?)(?=[.,;)]*(?:\s|$|<))|(^|[\s,(])@([A-Za-z][A-Za-z0-9_]{3,31})(?![\w@.])|(\+?\d[\d\s()-]{8,}\d)/g;
    return esc(text).replace(re, function (m, url, pre, nick, tel) {
      if (url) {
        if (Core.isPhoneTelegram && Core.isPhoneTelegram(url.replace(/&amp;/g, '&'))) return url;
        return '<a href="' + url + '" target="_blank" rel="noopener noreferrer nofollow">' + url + '</a>';
      }
      if (nick) {
        var tu = 'https://t.me/' + nick;
        if (Core.isPhoneTelegram && Core.isPhoneTelegram(tu)) return pre + '@' + nick;
        return pre + '<a href="' + tu + '" target="_blank" rel="noopener noreferrer">@' + nick + '</a>';
      }
      if (tel && phones) return '<a href="tel:' + tel.replace(/[^\d+]/g, '') + '">' + tel + '</a>';
      return m;
    });
  }
  function linkLabel(u) { try { var x = new URL(u); return x.hostname.replace(/^www\./, '') + (x.pathname.length > 1 ? x.pathname.replace(/\/$/, '') : ''); } catch (e) { return u; } }

  /* ---------- постепенная подгрузка ---------- */
  var lazy = { io: null, items: [], pos: 0, render: null, step: 20, box: null, more: null };
  function lazyStop() { if (lazy.io) { lazy.io.disconnect(); lazy.io = null; } lazy.items = []; }
  function lazyStart(box, items, renderItem, step, restoreCount) {
    lazyStop();
    lazy.box = box; lazy.items = items; lazy.render = renderItem; lazy.step = step; lazy.pos = 0;
    box.innerHTML = '';
    var more = document.createElement('div'); more.className = 'more'; more.innerHTML = '<button class="btn btn--ghost" type="button">' + esc(S.buttons.more) + '</button>';
    lazy.more = more; box.parentNode.insertBefore(more, box.nextSibling);
    more.firstChild.addEventListener('click', lazyNext);
    lazyNext(restoreCount || step);
    if ('IntersectionObserver' in window) {
      lazy.io = new IntersectionObserver(function (e) { if (e[e.length - 1].isIntersecting) lazyNext(); }, { rootMargin: '900px 0px' });
      lazy.io.observe(more);
    }
  }
  function lazyNext(n) {
    if (typeof n !== 'number') n = lazy.step;
    if (lazy.pos >= lazy.items.length) return;
    var html = '', end = Math.min(lazy.items.length, lazy.pos + n);
    for (; lazy.pos < end; lazy.pos++) html += lazy.render(lazy.items[lazy.pos]);
    lazy.box.insertAdjacentHTML('beforeend', html);
    if (lazy.pos >= lazy.items.length) { lazy.more.hidden = true; if (lazy.io) lazy.io.disconnect(); return; }
    // если «хвост» всё ещё рядом с экраном (длинный экран, короткая порция) — дорисовываем ещё, пока не уйдёт за 900px
    if (lazy.io && lazy.more.getBoundingClientRect().top < window.innerHeight + 900) setTimeout(function () { if (lazy.more && lazy.more.getBoundingClientRect().top < window.innerHeight + 900) lazyNext(); }, 30);
  }
  // Поправляем ссылку-сентинел, если страница короче экрана: IO сам срабатывает при первом наблюдении.

  /* ---------- страницы ---------- */
  var view = null;   // последний результат запроса (для подсчётов в панели фильтров)
  function activeFilterCount(st) {
    return ['market', 'cat', 'sup', 'alive', 'kind'].reduce(function (n, k) { return n + (st[k] ? 1 : 0); }, 0) + ((st.min || st.max) ? 1 : 0);
  }

  function feedCard(it) {
    var Sfeed = S.feed, badge = FeedUI.timeBadge(it.date, S);
    var price = (it.priceMin != null) ? esc(priceText(it.priceMin, it.priceMax)) : esc(Sfeed.noPrice);
    var favOn = FeedUI.hasPost(it.id);
    var photo = it.photo
      ? '<img class="js-photo" src="' + esc(it.photo) + '" alt="' + esc(FeedUI.displayTitle(it)) + '" loading="lazy" decoding="async" width="390" height="390">'
      : '<span class="ph-initials" aria-hidden="true">' + esc(FeedUI.initials(it.supplierName || it.channel)) + '</span>';
    var flags = (it.wholesaleFlags || []).map(function (f) { return '<span class="tag tag--opt">' + esc(f) + '</span>'; }).join('');
    var loc = (it.pavilion && !it.placeUnclear) ? esc(it.pavilion) : esc(S.card.noPavilion);
    return '<article class="feed-card" data-post="' + esc(it.id) + '">' +
      '<div class="feed-card__photo' + (it.photo ? '' : ' nophoto') + '">' + photo +
      '<span class="time-badge time-badge--' + badge.key + '">' + esc(badge.label) + '</span>' +
      '<button type="button" class="favbtn' + (favOn ? ' on' : '') + '" data-fav-post="' + esc(it.id) + '" aria-pressed="' + favOn + '" aria-label="' + esc(favOn ? Sfeed.favOff : Sfeed.favAdd) + '">♡</button>' +
      '</div>' +
      '<div class="feed-card__body">' +
      '<div class="feed-card__price">' + price + flags + '</div>' +
      '<h3 class="feed-card__title">' + esc(FeedUI.displayTitle(it)) + '</h3>' +
      (it.category ? '<div class="feed-card__cat">' + esc(it.category) + '</div>' : '') +
      '<div class="meta"><a class="supplier" href="#/supplier/' + encodeURIComponent(it.supplierId) + '">' + esc(it.supplierName || it.channel) + '</a></div>' +
      '<div class="meta meta--loc">' + marketBadge(it.markets) + '<span>' + loc + '</span></div>' +
      '<div class="feed-card__actions">' +
        (it.post ? '<a class="btn btn--primary" href="' + esc(it.post) + '" target="_blank" rel="noopener noreferrer">' + esc(Sfeed.openPost) + '</a>' : '') +
        '<button type="button" class="btn btn--ghost" data-write="' + esc(it.id) + '">' + esc(Sfeed.write) + '</button>' +
        '<a class="btn btn--ghost" href="#/supplier/' + encodeURIComponent(it.supplierId) + '">' + esc(Sfeed.where) + '</a>' +
      '</div></div></article>';
  }
  function withDaySections(list) {
    if (!list || list.length < 2) return list || [];
    var keys = list.map(function (it) { return FeedUI.daySection(it.date); });
    var uniq = {};
    keys.forEach(function (k) { uniq[k] = 1; });
    if (Object.keys(uniq).length < 2) return list;
    var out = [], last = '';
    for (var i = 0; i < list.length; i++) {
      if (keys[i] !== last) { last = keys[i]; out.push({ _section: last }); }
      out.push(list[i]);
    }
    return out;
  }
  function feedOrSection(it) {
    if (it && it._section) return '<h2 class="feed-section">' + esc(FeedUI.sectionLabel(it._section, S)) + '</h2>';
    return feedCard(it);
  }
  function periodChips(st) {
    var items = [['24h', S.feed.period24], ['3d', S.feed.period3], ['7d', S.feed.period7], ['all', S.feed.periodAll]];
    var cur = st.period || '24h';
    return '<div class="chips chips--period" role="group" aria-label="Период">' + items.map(function (x) {
      var on = cur === x[0];
      return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-period="' + x[0] + '" aria-pressed="' + on + '">' + esc(x[1]) + '</button>';
    }).join('') + '</div>';
  }
  function catChips(st, cats) {
    if (!cats || !cats.length) return '';
    var top = cats.slice(0, 10);
    return '<div class="chips chips--cats" role="group" aria-label="Категория">' +
      '<button type="button" class="chip' + (!st.cat ? ' on' : '') + '" data-patch=\'{"cat":""}\'>Все</button>' +
      top.map(function (c) {
        var on = st.cat === c;
        return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-patch=\'' + esc(JSON.stringify({ cat: on ? '' : c })) + '\'>' + esc(c) + '</button>';
      }).join('') + '</div>';
  }

  function renderHome(st, restore) {
    var app = $('app');
    var list = FeedUI.queryFeed(Data.feed || [], st);
    view = { nOffers: list.length, nSuppliers: 0, groups: [], flat: list };
    var upd = FeedUI.updatedLabel(Data.feedUpdatedAt, S);
    var found = fmt(S.feed.found, { N: list.length.toLocaleString('ru-RU') });
    var head = '<div class="feed-head">' +
      '<p class="feed-lead">' + esc(S.feed.lead) + '</p>' +
      (upd ? '<p class="feed-updated" id="feed-updated">' + esc(fmt(S.feed.updated, { 'время': upd })) + '</p>' : '') +
      periodChips(st) + catChips(st, Data.feedCategories) +
      '<div class="resbar"><p class="resbar__count" id="count">' + esc(found) + '</p></div></div>';
    var chips = '';
    function chip(label, patch) { return '<button class="chip chip--rm" type="button" data-patch=\'' + esc(JSON.stringify(patch)) + '\'>' + esc(label) + ' <span aria-hidden="true">×</span></button>'; }
    if (st.cat) chips += chip(st.cat, { cat: '' });
    if (st.min || st.max) chips += chip((st.min ? S.filters.priceFrom + ' ' + st.min : '') + (st.max ? ' ' + S.filters.priceTo + ' ' + st.max : '') + ' ₽', { min: '', max: '' });
    if (st.opt) chips += chip(S.feed.optOnly, { opt: '' });
    if (chips) head += '<div class="chips chips--wrap activebar">' + chips + '</div>';
    if (!list.length) {
      var msg = st.q ? fmt(S.feed.emptyQuery, { 'запрос': st.q }) : S.feed.empty;
      app.innerHTML = head + '<div class="empty"><h2>' + esc(msg) + '</h2><button class="btn btn--primary" type="button" data-reset>' + esc(S.empty.reset) + '</button></div>';
      lazyStop(); return;
    }
    app.innerHTML = head + '<div id="list" class="feed"></div>';
    lazyStart($('list'), withDaySections(list), feedOrSection, CFG.PAGE_FEED || 16, restore && restore.n);
  }
  function renderFav() {
    var app = $('app');
    var posts = FeedUI.favPosts().map(function (id) {
      return (Data.feed || []).find(function (x) { return x.id === id; });
    }).filter(Boolean);
    var sups = FeedUI.favSups().map(function (id) { return Data.supMap[id]; }).filter(Boolean);
    var h = '<div class="page-head"><h1>' + esc(S.fav.title) + '</h1></div>';
    if (!posts.length && !sups.length) {
      app.innerHTML = h + '<div class="empty"><h2>' + esc(S.fav.empty) + '</h2></div>'; lazyStop(); return;
    }
    if (posts.length) {
      h += '<h2 class="section-title">' + esc(S.fav.posts) + '</h2><div class="feed">' + posts.map(feedCard).join('') + '</div>';
    }
    if (sups.length) {
      h += '<h2 class="section-title">' + esc(S.fav.suppliers) + '</h2><div class="list list--suppliers">' + sups.map(supplierCard).join('') + '</div>';
      h += '<p><a class="btn btn--primary" href="#/route">' + esc(S.fav.route) + '</a></p>';
    }
    app.innerHTML = h; lazyStop();
  }
  function renderRoute() {
    var app = $('app');
    var ids = FeedUI.favSups();
    var hashIds = (state && state.id) || '';
    var list = FeedUI.sortRoute(ids.map(function (id) { return Data.supMap[id]; }).filter(Boolean));
    var h = '<div class="page-head"><h1>' + esc(S.fav.route) + '</h1><p class="feed-lead">' + esc(S.fav.routeLead) + '</p></div>';
    if (!list.length) { app.innerHTML = h + '<div class="empty"><h2>' + esc(S.fav.routeEmpty) + '</h2></div>'; lazyStop(); return; }
    var curM = '';
    h += '<ol class="route">';
    list.forEach(function (s, i) {
      var m = (s.markets && s.markets[0]) || '';
      if (m !== curM) { h += '<li class="route__market">' + esc(m || 'Рынок') + '</li>'; curM = m; }
      var active = s.lastPostAt ? '<div class="meta">' + esc(FeedUI.activeAgo(s.lastPostAt, S)) + '</div>' : '';
      h += '<li class="route__item"><span class="route__n">' + (i + 1) + '</span>' +
        '<div><a href="#/supplier/' + encodeURIComponent(s.id) + '">' + esc(s.name) + '</a>' +
        '<div class="meta meta--loc">' + marketBadge(s.markets) + '<span>' + esc(s.pavilion || S.card.noPavilion) + '</span></div>' + active + '</div></li>';
    });
    h += '</ol><p><button type="button" class="btn btn--primary" data-share-route>' + esc(S.fav.share) + '</button></p>';
    app.innerHTML = h; lazyStop();
  }
  function renderSuppliers(st, restore) {
    var app = $('app'), list = querySuppliers(st);
    var chips = '';
    function chip(label, patch) { return '<button class="chip chip--rm" type="button" data-patch=\'' + esc(JSON.stringify(patch)) + '\'>' + esc(label) + ' <span aria-hidden="true">×</span></button>'; }
    if (st.cat) chips += chip(st.cat, { cat: '' });
    if (st.kind) chips += chip(kindLabel(st.kind), { kind: '' });
    var head = '<div class="resbar"><p class="resbar__count" id="count">' + esc(fmt(S.counts.foundSuppliers, { N: list.length.toLocaleString('ru-RU') })) + '</p></div>' +
      '<div class="chips chips--wrap" id="kind-chips" role="group" aria-label="' + esc(S.filters.kind) + '">' +
        kindOptions().map(function (x) {
          var on = (st.kind || '') === x[0];
          return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-kind="' + esc(x[0]) + '" aria-pressed="' + on + '">' + esc(x[1]) + '</button>';
        }).join('') + '</div>' +
      (chips ? '<div class="chips chips--wrap activebar">' + chips + '</div>' : '');
    var guidesHtml = guidesTeaser();
    if (!list.length) { app.innerHTML = head + guidesHtml + '<div class="empty"><h2>' + esc(S.empty.suppliersEmpty) + '</h2><button class="btn btn--primary" type="button" data-reset>' + esc(S.empty.reset) + '</button></div>'; lazyStop(); return; }
    app.innerHTML = head + guidesHtml + '<div id="list" class="list list--suppliers"></div>';
    lazyStart($('list'), list, function (x) { return supplierCard(x.s); }, CFG.PAGE_OFFERS, restore && restore.n);
  }
  function renderSupplier(st, restore) {
    var app = $('app'), s = Data.supMap[st.id] || (Data.guideMap && Data.guideMap[st.id]);
    if (!s) return renderNotFound();
    var offers = (Data.bySupplier[s.id] || []).slice().sort(sortOffers);
    var rows = '';
    function row(label, html) { return html ? '<div class="kv"><dt>' + esc(label) + '</dt><dd>' + html + '</dd></div>' : ''; }
    var links = s.links && s.links.length ? '<div class="chips chips--wrap">' + s.links.map(function (x) { if (!/^(https?:|mailto:)/i.test(x.u) || (Core.isPhoneTelegram && Core.isPhoneTelegram(x.u))) return ''; return '<a class="chip" href="' + esc(x.u) + '" target="_blank" rel="noopener noreferrer nofollow">' + esc(x.l ? x.l + ': ' : '') + esc(x.u.replace(/^mailto:/, '')===x.u ? linkLabel(x.u) : x.u.replace(/^mailto:/, '')) + '</a>'; }).join('') + '</div>' : '';
    var src = s.source ? linkify(s.source) : '';
    var cats = s._cats.length ? '<div class="chips chips--wrap">' + s._cats.map(function (c) { return '<span class="chip chip--sm">' + esc(c) + '</span>'; }).join('') + '</div>' : '';
    var aka = (s.names && s.names.length > 1) ? '<p class="scard__aka">' + esc(fmt(S.supplier.alsoNamed, { 'имена': s.names.slice(1).join(', ') })) + '</p>' : '';
    var chAll = channelButtons(s, 'btn btn--primary');
    var merged = s.merged ? '<span class="tag tag--merged">' + esc(fmt(S.supplier.mergedHint, { N: s.memberCount || s.names.length })) + '</span>' : '';
    app.innerHTML = '<section class="shead"><h1>' + esc(s.name) + '</h1>' + aka +
      '<div class="tags">' + kindBadge(s) + verifiedBadge(s.verified) + demoBadge(s.demo) + placeBadges(s) + merged + '</div>' +
      '<div class="meta meta--loc">' + marketBadge(s.markets) + '<span>' + esc(s.pavilion || S.card.noPavilion) + '</span></div>' +
      (chAll ? '<div class="shead__actions shead__chans">' + chAll + '</div>' : '') +
      '<dl class="kvs">' + row(S.supplier.categories, cats) + row(S.supplier.channels, s.channels && s.channels.length > 1 ? channelButtons(s, 'chip') : '') +
      row(S.supplier.contacts, s.contacts ? linkify(s.contacts, true) : '') + row(S.supplier.links, links) +
      row(S.supplier.source, src) + row(S.supplier.notes, s.notes ? linkify(s.notes) : '') + '</dl></section>' +
      (s.lastPostAt ? '<p class="meta">' + esc(FeedUI.activeAgo(s.lastPostAt, S)) + '</p>' : '') +
      '<p><button type="button" class="btn btn--ghost' + (FeedUI.hasSup(s.id) ? ' on' : '') + '" data-fav-sup="' + esc(s.id) + '">' + (FeedUI.hasSup(s.id) ? '♡ в избранном' : '♡ в маршрут') + '</button></p>' +
      '<h2 class="h2">' + esc(S.feed.title) + ((Data.feedBySupplier[s.id] || []).length ? ' · ' + (Data.feedBySupplier[s.id] || []).length : '') + '</h2>' +
      ((Data.feedBySupplier[s.id] || []).length ? '<div id="list" class="feed"></div>' : (offers.length ? '<div id="list" class="list"></div>' : '<div class="empty"><p>' + esc(S.supplier.empty) + '</p></div>')) +
      '<p class="note">' + esc(S.supplier.disclaimer) + '</p>';
    var feedItems = (Data.feedBySupplier && Data.feedBySupplier[s.id]) || [];
    if (feedItems.length) lazyStart($('list'), feedItems, feedCard, CFG.PAGE_FEED || 16, restore && restore.n);
    else if (offers.length) {
      lazyStart($('list'), offers, function (o) {
        var gg = Data.groups.get(o.group), pr = gg.offers.filter(function (x) { return x.priceMin != null; }).sort(sortOffers);
        var g = pr.length > 1 ? { offers: gg.offers, min: pr[0].priceMin, lastMin: pr[pr.length - 1].priceMin } : null;
        return offerCard(o, { g: g, compare: true });
      }, CFG.PAGE_OFFERS, restore && restore.n);
    } else lazyStop();
  }
  function guideCard(g) {
    var ch = channelButtons(g, 'btn btn--ghost btn--sm');
    return '<article class="gcard"><h3 class="gcard__name">' + esc(g.name) + '</h3>' +
      '<div class="meta meta--loc">' + marketBadge(g.markets) + '</div>' +
      (g.notes && /официал|агрегатор|чат|канал рынка/i.test(g.notes) ? '' : '') +
      (ch ? '<div class="gcard__actions">' + ch + '</div>' : '') + '</article>';
  }
  function guidesTeaser() {
    var gs = Data.guides || [];
    if (!gs.length) return '';
    var show = gs.slice(0, 8);
    var more = gs.length - show.length;
    return '<section class="guides" id="guides"><h2 class="guides__title">' + esc(S.guides.title) + '</h2>' +
      '<p class="guides__lead">' + esc(S.guides.lead) + '</p>' +
      '<div class="guides__row">' + show.map(guideCard).join('') + '</div>' +
      (more > 0 ? '<a class="link guides__all" href="#/channels">' + esc(fmt(S.guides.all, { N: gs.length })) + '</a>' : '') +
      '</section>';
  }
  function renderChannels() {
    var gs = Data.guides || [];
    var head = '<section class="guides guides--page" id="guides"><h1 class="guides__title">' + esc(S.guides.title) + '</h1>' +
      '<p class="guides__lead">' + esc(S.guides.lead) + '</p>';
    if (!gs.length) { $('app').innerHTML = head + '<div class="empty"><p>' + esc(S.guides.empty) + '</p></div></section>'; lazyStop(); return; }
    $('app').innerHTML = head + '<div class="guides__list">' + gs.map(guideCard).join('') + '</div></section>';
    lazyStop();
  }
  function renderData() {
    var c = Data.catalog, im = c.import || {}, info = Data.sourceInfo;
    var rows = (im.issues || []).slice(0, 100).map(function (i) { return '<tr><td>' + esc(i.level) + '</td><td>' + esc(i.table) + '</td><td>' + esc(i.row) + '</td><td>' + esc(i.field) + '</td><td>' + esc(i.message) + (i.value ? ' <code>' + esc(i.value) + '</code>' : '') + '</td></tr>'; }).join('');
    $('app').innerHTML = '<section class="shead"><h1>' + esc(S.data.title) + '</h1><dl class="kvs">' +
      '<div class="kv"><dt>' + esc(S.data.source) + '</dt><dd>' + esc(info.kind === 'csv' ? 'Google-таблицы (CSV)' : 'data/catalog.json') + (info.fallback ? ' — ' + esc(S.errors.dataFallback) : '') + '</dd></div>' +
      '<div class="kv"><dt>' + esc(S.data.generated) + '</dt><dd>' + esc(c.generated_at ? dateText(c.generated_at) : '—') + '</dd></div>' +
      '<div class="kv"><dt>' + esc(S.data.loaded.split(':')[0]) + '</dt><dd>' + esc(plural(Data.suppliers.length, S.counts.suppliers) + ', ' + plural(Data.offers.length, S.counts.items)) + '</dd></div></dl></section>' +
      '<h2 class="h2">' + esc(S.data.issues) + ' (' + ((im.errors || 0) + (im.warnings || 0)) + ')</h2>' +
      (rows ? '<div class="tablewrap"><table class="issues"><thead><tr>' + S.data.cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div>' : '<p class="note">' + esc(S.data.none) + '</p>');
    lazyStop();
  }
  function renderNotFound() {
    $('app').innerHTML = '<div class="empty"><h2>404</h2><p>' + esc(S.errors.notFound) + '</p><a class="btn btn--primary" href="#/">' + esc(S.buttons.toHome) + '</a></div>'; lazyStop();
  }
  function renderLoading() {
    var sk = ''; for (var i = 0; i < 4; i++) sk += '<div class="card skeleton"><div class="photo"></div><div class="card__body"><i></i><i></i><i></i></div></div>';
    $('app').innerHTML = '<div class="list" aria-busy="true" aria-label="' + esc(S.loading) + '">' + sk + '</div>';
  }
  function renderError(msg) {
    $('app').innerHTML = '<div class="empty"><h2>' + esc(msg) + '</h2><button class="btn btn--primary" type="button" id="retry">' + esc(S.buttons.retry) + '</button></div>';
    $('retry').onclick = boot;
  }

  /* ---------- общая «оболочка»: поиск, чипы рынков, нижнее меню ---------- */
  var scrollMem = {};
  function syncChrome(st) {
    var isList = st.route === 'home' || st.route === 'suppliers';
    $('searchbar').hidden = !isList;
    $('market-chips').hidden = !isList;
    $('btn-back').hidden = isList;
    $('btn-back-text').textContent = S.buttons.backToSearch;
    $('q').placeholder = st.route === 'suppliers' ? S.search.placeholderSuppliers : S.search.placeholder;
    if (document.activeElement !== $('q')) $('q').value = st.q;
    $('q-clear').hidden = !st.q;
    var n = st.route === 'suppliers' ? ((st.cat ? 1 : 0) + (st.kind ? 1 : 0)) : activeFilterCount(st);
    $('filters-label').textContent = S.filters.title; $('filters-count').textContent = n || ''; $('filters-count').hidden = !n; $('btn-filters').setAttribute('aria-label', n ? fmt(S.filters.badge, { N: n }) : S.filters.title);
    $('btn-filters').classList.toggle('on', n > 0);
    var mk = [''].concat(Data.markets || []), html = '';
    mk.forEach(function (m) {
      var on = (st.market || '') === m;
      html += '<button type="button" class="chip' + (on ? ' on' : '') + '" data-market="' + esc(m) + '" aria-pressed="' + on + '">' + (m ? '<i class="dot ' + marketClass(m) + '"></i>' : '') + esc(m || S.filters.allMarkets) + '</button>';
    });
    $('market-chips').innerHTML = html;
    $('tab-products').classList.toggle('on', st.route === 'home');
    $('tab-suppliers').classList.toggle('on', st.route === 'suppliers');
    if ($('tab-fav')) $('tab-fav').classList.toggle('on', st.route === 'fav' || st.route === 'route');
    $('tab-products').firstElementChild.nextElementSibling.textContent = S.nav.products;
    $('tab-suppliers').firstElementChild.nextElementSibling.textContent = S.nav.suppliers;
    if ($('tab-fav') && $('tab-fav').querySelector('span')) $('tab-fav').querySelector('span').textContent = S.nav.fav;
    document.title = (st.route === 'supplier' && Data.supMap[st.id] ? Data.supMap[st.id].name + ' — ' : '') + S.siteTitle;
  }
  var prevPath = null, prevHash = null;
  function onRoute(fromReplace) {
    if (!Data.ready) return;
    var st = state = parseHash();
    var key = location.hash || '#/';
    if (prevHash !== null && !fromReplace) scrollMem[prevHash] = { y: window.scrollY, n: lazy.pos };
    var restore = (!fromReplace && !forwardNav && prevHash !== null) ? scrollMem[key] : null;
    if (!fromReplace) forwardNav = false;
    var t0 = performance.now();
    syncChrome(st);
    if (st.route === 'home') renderHome(st, restore);
    else if (st.route === 'suppliers') renderSuppliers(st, restore);
    else if (st.route === 'supplier') renderSupplier(st, restore);
    else if (st.route === 'channels') renderChannels();
    else if (st.route === 'data') renderData();
    else if (st.route === 'fav') renderFav();
    else if (st.route === 'route') renderRoute();
    else renderNotFound();
    var ms = Math.round(performance.now() - t0);
    if (st.route === 'home') { perf.searches.push({ q: st.q, ms: ms, queryMs: view && view.ms, results: view && view.nOffers }); if (perf.searches.length > 50) perf.searches.shift(); }
    perf.lastRenderMs = ms;
    if (!perf.marks['first-render']) Data.mark('first-render');
    if (restore) window.scrollTo(0, restore.y); else if (!fromReplace || window.scrollY > 120) window.scrollTo(0, 0);
    prevHash = key; prevPath = st.route;
    if (!$('sheet').hidden) fillSheet();
    document.documentElement.dataset.ready = '1';
    document.documentElement.dataset.route = st.route;
  }

  /* ---------- панель фильтров ---------- */
  function sheetHtml(st) {
    var h = '';
    function sel(id, label, items, cur, all) { return '<label class="field"><span>' + esc(label) + '</span><select id="' + id + '"><option value="">' + esc(all) + '</option>' +
      items.map(function (x) { return '<option value="' + esc(x) + '"' + (x === cur ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></label>'; }
    h += '<div class="field"><span>' + esc(S.filters.market) + '</span><div class="chips chips--wrap" id="sh-markets">' +
      [''].concat(Data.markets).map(function (m) { var on = (st.market || '') === m; return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-market="' + esc(m) + '" aria-pressed="' + on + '">' + esc(m || S.filters.allMarkets) + '</button>'; }).join('') + '</div></div>';
    h += sel('sh-cat', S.filters.category, st.route === 'suppliers' ? Data.supplierCategories : Data.categories, st.cat, S.filters.allCategories);
    h += '<div class="field"><span>' + esc(S.filters.kind) + '</span><div class="chips chips--wrap" id="sh-kinds">' +
      kindOptions().map(function (x) {
        var on = (st.kind || '') === x[0];
        return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-kind="' + esc(x[0]) + '" aria-pressed="' + on + '">' + esc(x[1]) + '</button>';
      }).join('') + '</div></div>';
    if (st.route === 'home') {
      h += '<div class="field"><span>' + esc(S.filters.price) + '</span><div class="range2"><input id="sh-min" type="number" inputmode="numeric" min="0" placeholder="' + esc(S.filters.priceFrom) + '" value="' + esc(st.min) + '" aria-label="' + esc(S.filters.priceFrom) + '"><b>—</b><input id="sh-max" type="number" inputmode="numeric" min="0" placeholder="' + esc(S.filters.priceTo) + '" value="' + esc(st.max) + '" aria-label="' + esc(S.filters.priceTo) + '"></div></div>';
      h += '<label class="check"><input id="sh-opt" type="checkbox"' + (st.opt ? ' checked' : '') + '><span>' + esc(S.feed.optOnly) + '</span></label>';
      var sorts = [['new', S.feed.sortNew], ['asc', S.filters.sortAsc], ['desc', S.filters.sortDesc]], eff = st.sort || 'new';
      h += '<label class="field"><span>' + esc(S.filters.sort) + '</span><select id="sh-sort">' + sorts.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === eff ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select></label>';
    }
    return h;
  }
  function fillSheet() {
    $('sheet-body').innerHTML = sheetHtml(state);
    var dl = $('sup-list');
    if (dl) {  // список поставщиков для подсказки (одна строка на поставщика с товарами)
      var sorted = Data.suppliers.filter(function (s) { return s.count > 0; });
      dl.innerHTML = sorted.map(function (s) { return '<option value="' + esc(s.name) + '"></option>'; }).join('');
    }
    updateApply();
  }
  function updateApply() {
    var n = state.route === 'suppliers' ? querySuppliers(state).length : (state.route === 'home' ? FeedUI.queryFeed(Data.feed || [], state).length : (view ? view.nOffers : 0));
    $('sheet-apply').textContent = fmt(S.filters.show, { N: n.toLocaleString('ru-RU') });
  }
  var lastFocus = null;
  function openSheet() { lastFocus = document.activeElement; $('sheet-title').textContent = S.filters.title; $('sheet-close').textContent = S.filters.close; $('sheet-reset').textContent = S.filters.reset; fillSheet(); $('sheet').hidden = false; $('sheet-backdrop').hidden = false; document.body.classList.add('noscroll'); $('sheet-close').focus(); }
  function closeSheet() { $('sheet').hidden = true; $('sheet-backdrop').hidden = true; document.body.classList.remove('noscroll'); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  function resetFilters() {
    if (state.route === 'suppliers') setState({ q: '', market: '', cat: '', kind: '' }, true);
    else setState({ q: '', market: '', cat: '', min: '', max: '', sup: '', group: '', alive: '', sort: '', kind: '', period: '24h', opt: '' }, true);
    window.scrollTo(0, 0);
  }

  /* ---------- события ---------- */
  function bind() {
    var onType = debounce(function () { setState({ q: $('q').value.trim() }, true); }, CFG.SEARCH_DEBOUNCE_MS);
    $('q').addEventListener('input', function () { $('q-clear').hidden = !$('q').value; onType(); });
    $('search-form').addEventListener('submit', function (e) { e.preventDefault(); setState({ q: $('q').value.trim() }, true); $('q').blur(); });
    $('q-clear').addEventListener('click', function () { $('q').value = ''; setState({ q: '' }, true); $('q').focus(); });
    $('btn-filters').addEventListener('click', openSheet);
    $('sheet-close').addEventListener('click', closeSheet);
    $('sheet-apply').addEventListener('click', closeSheet);
    $('sheet-backdrop').addEventListener('click', closeSheet);
    $('sheet-reset').addEventListener('click', function () { resetFilters(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('sheet').hidden) closeSheet(); });
    $('btn-back').addEventListener('click', function () { if (navDepth > 0 && history.length > 1) { navDepth--; history.back(); } else { location.hash = '#/'; } });
        document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="#/"]'); if (a) { navDepth++; forwardNav = true; }
      var b = e.target.closest('[data-kind]');
      if (b) { var inSheet = !!b.closest('#sheet'); setState({ kind: b.getAttribute('data-kind') }, inSheet); return; }
      b = e.target.closest('[data-market]');
      if (b) { var inSheet = !!b.closest('#sheet'); setState({ market: b.getAttribute('data-market') }, inSheet); return; }
      b = e.target.closest('[data-expand]');
      if (b && view) { var gg = view.groups.find(function (x) { return x.key === b.getAttribute('data-expand'); }); if (gg) b.closest('.group').outerHTML = groupBlock(gg, true); return; }
      b = e.target.closest('[data-view]'); if (b) { setState({ view: b.getAttribute('data-view') }, false); return; }
      b = e.target.closest('[data-patch]'); if (b) { setState(JSON.parse(b.getAttribute('data-patch')), false); return; }
      if (e.target.closest('[data-reset]')) resetFilters();
      b = e.target.closest('[data-period]'); if (b) { setState({ period: b.getAttribute('data-period') }, false); return; }
      b = e.target.closest('[data-fav-post]');
      if (b) { var on = FeedUI.togglePost(b.getAttribute('data-fav-post')); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); toast(on ? S.feed.favAdd : S.feed.favOff); return; }
      b = e.target.closest('[data-fav-sup]');
      if (b) { var on2 = FeedUI.toggleSup(b.getAttribute('data-fav-sup')); b.classList.toggle('on', on2); toast(on2 ? S.feed.favAdd : S.feed.favOff); return; }
      b = e.target.closest('[data-write]');
      if (b) {
        var item = (Data.feed || []).find(function (x) { return x.id === b.getAttribute('data-write'); });
        if (item) {
          var text = FeedUI.writeText(item, S);
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { toast(S.fav.writeCopied); }, function () { toast(text); });
          else toast(text);
        }
        return;
      }
      if (e.target.closest('[data-share-route]')) {
        var url = location.origin + location.pathname + '#/route';
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { toast(S.fav.copied); });
        else toast(url);
        return;
      }
    });
    var sheet = $('sheet');
    sheet.addEventListener('change', function (e) {
      var id = e.target.id;
      if (id === 'sh-cat') setState({ cat: e.target.value }, true);
      else if (id === 'sh-alive') setState({ alive: e.target.checked ? '1' : '' }, true);
      else if (id === 'sh-opt') setState({ opt: e.target.checked ? '1' : '' }, true);
      else if (id === 'sh-sort') setState({ sort: e.target.value }, true);
      else if (id === 'sh-sup') {
        var v = e.target.value.trim().toLowerCase(), best = null;
        if (v) Data.suppliers.forEach(function (s) { if (s.name.toLowerCase() === v && (!best || s.count > best.count)) best = s; });
        setState({ sup: best ? best.id : '' }, true);
      }
    });
    var onNum = debounce(function () { setState({ min: ($('sh-min').value || '').replace(/\D/g, ''), max: ($('sh-max').value || '').replace(/\D/g, '') }, true); }, 300);
    sheet.addEventListener('input', function (e) { if (e.target.id === 'sh-min' || e.target.id === 'sh-max') onNum(); });
    // Заглушка фото: если картинка не загрузилась — показываем плейсхолдер (событие error не всплывает, ловим на захвате)
    document.addEventListener('error', function (e) {
      var t = e.target; if (t && t.classList && t.classList.contains('js-photo')) { t.parentNode.classList.add('nophoto'); t.remove(); }
    }, true);
    window.addEventListener('hashchange', function () { onRoute(false); });
    window.addEventListener('online', function () { if (!Data.ready) boot(); });
  }

  function footer() {
    var info = Data.sourceInfo, d = Data.catalog && Data.catalog.generated_at;
    var im = Data.catalog && Data.catalog.import;
    $('footer').innerHTML = '<p class="footer__short">' + esc(S.disclaimer.short) + '</p>' +
      '<details class="about"><summary>' + esc(S.about.title) + '</summary>' + S.about.text.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '<p>' + esc(S.disclaimer.full) + '</p></details>' +
      '<section class="addsup"><h2>' + esc(S.addSupplier.title) + '</h2><p>' + esc(S.addSupplier.lead) + ' ' + esc(S.addSupplier.text) + '</p><p><b>' +
        (CFG.SITE && CFG.SITE.freePlacement ? esc(S.addSupplier.free) + ' ' : '') + esc(S.addSupplier.term) + '</b></p>' +
        (CFG.ADD_SUPPLIER_URL ? '<p><a class="btn btn--ghost" href="' + esc(CFG.ADD_SUPPLIER_URL) + '" target="_blank" rel="noopener noreferrer">' + esc(S.addSupplier.button) + '</a></p>' : '') + '</section>' +
      '<p class="footer__meta">' + ((Data.guides && Data.guides.length) ? '<a href="#/channels">' + esc(S.guides.link) + '</a> · ' : '') + (d ? esc(fmt(S.card.updated, { 'дата': dateText(d) })) + ' ' : '') + '<a href="#/data">' + esc(S.data.link) + '</a>' +
      (info.fallback ? ' · ' + esc(S.errors.dataFallback) : '') + '</p>';
  }

  /* ---------- запуск ---------- */
  var bound = false;
  function boot() {
    $('brand-name').textContent = S.siteName; document.title = S.siteTitle;
    $('q').placeholder = S.search.placeholder; $('q-clear').setAttribute('aria-label', S.search.clear);
    $('tab-products').lastElementChild.textContent = S.nav.products; $('tab-suppliers').lastElementChild.textContent = S.nav.suppliers;
    if (!bound) { bind(); bound = true; }
    renderLoading();
    Data.load().then(function () { return Data.ensureFuse(); }).then(function (src) {
      perf.fuseSource = src; Data.buildIndex();
      if (Data.hasDemo) { $('demo-banner').textContent = S.data.demoBanner; $('demo-banner').hidden = false; }
      footer(); onRoute(false);
    }).catch(function (e) {
      console.error(e);
      renderError(navigator.onLine === false ? S.errors.offline : S.errors.server);
    });
  }
  boot();
})();
