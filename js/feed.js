/* Лента свежих постов, избранное и маршрут. Без зависимостей. */
(function (root) {
  'use strict';
  var FAV_POSTS = 'narynke_fav_posts';
  var FAV_SUPS = 'narynke_fav_suppliers';

  function loadList(key) {
    try {
      var raw = localStorage.getItem(key);
      var a = raw ? JSON.parse(raw) : [];
      return Array.isArray(a) ? a : [];
    } catch (e) { return []; }
  }
  function saveList(key, arr) {
    try { localStorage.setItem(key, JSON.stringify(arr)); } catch (e) {}
  }

  function favPosts() { return loadList(FAV_POSTS); }
  function favSups() { return loadList(FAV_SUPS); }
  function hasPost(id) { return favPosts().indexOf(id) >= 0; }
  function hasSup(id) { return favSups().indexOf(id) >= 0; }
  function togglePost(id) {
    var a = favPosts(), i = a.indexOf(id);
    if (i >= 0) a.splice(i, 1); else a.unshift(id);
    saveList(FAV_POSTS, a); return i < 0;
  }
  function toggleSup(id) {
    var a = favSups(), i = a.indexOf(id);
    if (i >= 0) a.splice(i, 1); else a.unshift(id);
    saveList(FAV_SUPS, a); return i < 0;
  }

  function hoursAgo(iso) {
    var t = Date.parse(iso);
    if (isNaN(t)) return Infinity;
    return (Date.now() - t) / 3600000;
  }
  function startOfLocalDay(d) {
    var x = d ? new Date(d) : new Date();
    x.setHours(0, 0, 0, 0);
    return x.getTime();
  }
  function timeBadge(iso, S) {
    var h = hoursAgo(iso);
    if (h <= 3) return { key: 'new', label: S.feed.badgeNew };
    if (h <= 1.5) return { key: 'hour', label: S.feed.badgeHour };
    var sod = startOfLocalDay();
    var t = Date.parse(iso);
    if (!isNaN(t) && t >= sod) return { key: 'today', label: S.feed.badgeToday };
    if (!isNaN(t) && t >= sod - 86400000) return { key: 'yday', label: S.feed.badgeYesterday };
    var days = Math.max(1, Math.round(h / 24));
    return { key: 'days', label: String(S.feed.badgeDays).replace('{N}', days) };
  }
  // «час назад» if < 90 min, but «новое» wins for < 3h — swap so hour is used only when we want it.
  function timeBadge2(iso, S) {
    var h = hoursAgo(iso);
    var t = Date.parse(iso);
    var sod = startOfLocalDay();
    if (h < 1.2) return { key: 'hour', label: S.feed.badgeHour };
    if (h <= 6) return { key: 'new', label: S.feed.badgeNew };
    if (!isNaN(t) && t >= sod) return { key: 'today', label: S.feed.badgeToday };
    if (!isNaN(t) && t >= sod - 86400000) return { key: 'yday', label: S.feed.badgeYesterday };
    var days = Math.max(1, Math.round(h / 24));
    return { key: 'days', label: String(S.feed.badgeDays).replace('{N}', days) };
  }
  function updatedLabel(iso, S) {
    if (!iso) return '';
    var min = (Date.now() - Date.parse(iso)) / 60000;
    if (isNaN(min) || min < 0) return '';
    if (min < 2) return S.feed.updatedJust;
    if (min < 60) return String(S.feed.updatedMin).replace('{N}', String(Math.round(min)));
    if (min < 24 * 60) return String(S.feed.updatedHours).replace('{N}', String(Math.max(1, Math.round(min / 60))));
    var d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }
  function periodCutoff(period) {
    var now = Date.now(), sod = startOfLocalDay();
    if (period === '24h' || period === 'today') return now - 86400000;
    if (period === '3d') return sod - 2 * 86400000;
    if (period === '7d' || period === 'week') return sod - 6 * 86400000;
    return 0;
  }
  function daySection(iso) {
    var t = Date.parse(iso), sod = startOfLocalDay();
    if (isNaN(t)) return 'earlier';
    if (t >= sod) return 'today';
    if (t >= sod - 86400000) return 'yesterday';
    return 'earlier';
  }
  function sectionLabel(key, S) {
    if (key === 'today') return S.feed.sectionToday;
    if (key === 'yesterday') return S.feed.sectionYesterday;
    return S.feed.sectionEarlier;
  }
  /* ---- популярные типы товара (быстрые чипы) ---- */
  var TYPES = [
    ['joggers', 'Джоггеры', /джогг?ер|jogger/],
    ['hoodie', 'Худи', /худи|толстовк|свитшот|hoodie/],
    ['jackets', 'Куртки', /куртк|пуховик|бомбер|ветровк|парк[аи]\b|пальто/],
    ['jeans', 'Джинсы', /джинс/],
    ['sneakers', 'Кроссовки', /кроссов|кед[ыа]|сникер/],
    ['shoes', 'Обувь', /обув|ботин|сапог|угги|уги\b|туфл|лофер|тапоч/],
    ['dresses', 'Платья', /плать/],
    ['suits', 'Костюмы', /костюм|двойк|тройк/],
    ['pants', 'Штаны', /штаны|брюк|леггинс|лосин/],
    ['tshirts', 'Футболки', /футболк|лонгслив|майк/],
    ['sweaters', 'Свитеры', /свитер|кофт|кардиган|водолазк/],
    ['kids', 'Детское', /детск|для мальчик|для девоч/],
    ['bags', 'Сумки', /сумк|рюкзак|кошел/],
    ['hats', 'Шапки и шарфы', /шапк|шарф|перчат|варежк/],
    ['home', 'Для дома', /постельн|плед|полотенц|одеял|подушк|штор/],
    ['beauty', 'Парфюм и косметика', /парфюм|духи|туалетн.. вода|косметик|крем\b/],
    ['gadgets', 'Электроника', /наушник|заряд|чехл|колонк|смарт.?час|power.?bank|пауэрбанк/]
  ];
  function norm(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е'); }
  function typeOf(key) { for (var i = 0; i < TYPES.length; i++) if (TYPES[i][0] === key) return TYPES[i]; return null; }
  function hay(it) { return it._hay || (it._hay = norm((it.title || '') + ' ' + (it.text || '') + ' ' + (it.category || ''))); }
  function thay(it) { return it._thay || (it._thay = norm((it.title || '') + ' ' + (it.text || ''))); }   // тип товара — только по тексту поста, без категорий поставщика
  function matchType(it, key) { var t = typeOf(key); return !!t && t[2].test(thay(it)); }
  /** Топ типов по реальной частоте в ленте (минимум 3 поста). */
  function popularTypes(items, limit) {
    var out = TYPES.map(function (t) {
      var n = 0; for (var i = 0; i < items.length; i++) if (t[2].test(thay(items[i]))) n++;
      return { key: t[0], label: t[1], n: n };
    }).filter(function (x) { return x.n >= 3; });
    out.sort(function (a, b) { return b.n - a.n; });
    return out.slice(0, limit || 12);
  }

  /** «Проверен»: verified=да в каталоге и проверка по своему каналу или каталогу рынка (не только общая витрина). */
  function isTrusted(s) { return !!(s && s.verified && !s.demo && (s.kind === 'telegram' || s.kind === 'catalog')); }
  function itemTrusted(it) { return isTrusted(it.supplier || (root.Data && Data.supMap && Data.supMap[it.supplierId])); }

  function groupOf(it) {
    var g = it.grp && root.Data && Data.feedGroups ? Data.feedGroups[it.grp] : null;
    return g && g.suppliers >= 2 ? g : null;
  }

  function matches(it, st, opts) {
    var cut = opts && opts.noPeriod ? 0 : periodCutoff(st.period || '24h');
    if (cut && it.date && Date.parse(it.date) < cut) return false;
    if (opts && opts.after && !(Date.parse(it.date) > opts.after)) return false;
    if (st.market && (it.markets || []).indexOf(st.market) < 0) return false;
    if (st.cat && it.category !== st.cat) return false;
    if (st.tp && !matchType(it, st.tp)) return false;
    if (st.opt && !it.wholesale) return false;
    if (st.ver && !itemTrusted(it)) return false;
    var min = st.min ? +st.min : 0, max = st.max ? +st.max : 0;
    if (min && (it.priceMin == null || it.priceMin < min) && (it.priceMax == null || it.priceMax < min)) return false;
    if (max && (it.priceMin == null || it.priceMin > max)) return false;
    var q = (st.q || '').trim();
    if (q) {
      var qn = norm(q).split(/\s+/).filter(Boolean);
      var h = hay(it) + ' ' + norm(it.supplierName);
      for (var i = 0; i < qn.length; i++) if (h.indexOf(qn[i]) < 0) return false;
    }
    return true;
  }

  function queryFeed(items, st, opts) {
    items = items || [];
    var out = [];
    for (var i = 0; i < items.length; i++) if (matches(items[i], st, opts)) out.push(items[i]);
    var sort = st.sort || 'new';
    out.sort(function (a, b) {
      if (sort === 'asc') return (a.priceMin == null ? 1 : 0) - (b.priceMin == null ? 1 : 0) || (a.priceMin || 0) - (b.priceMin || 0);
      if (sort === 'desc') return (a.priceMin == null ? 1 : 0) - (b.priceMin == null ? 1 : 0) || (b.priceMin || 0) - (a.priceMin || 0);
      return Date.parse(b.date || 0) - Date.parse(a.date || 0);
    });
    if (opts && opts.noCollapse) return out;
    // одинаковый товар у разных поставщиков — одна карточка (первая по текущей сортировке)
    var seen = {}, res = [];
    for (var j = 0; j < out.length; j++) {
      var g = groupOf(out[j]);
      if (g) { if (seen[out[j].grp]) continue; seen[out[j].grp] = 1; }
      res.push(out[j]);
    }
    return res;
  }

  /** Предложения группы: по одному на поставщика (самый свежий пост), дешёвые сверху, без цены — в конце. */
  function groupOffers(g) {
    var bySup = {};
    g.items.forEach(function (it) {
      var cur = bySup[it.supplierId];
      if (!cur || Date.parse(it.date) > Date.parse(cur.date) || (cur.priceMin == null && it.priceMin != null)) bySup[it.supplierId] = it;
    });
    var list = Object.keys(bySup).map(function (k) { return bySup[k]; });
    list.sort(function (a, b) { return (a.priceMin == null ? 1 : 0) - (b.priceMin == null ? 1 : 0) || (a.priceMin || 0) - (b.priceMin || 0) || Date.parse(b.date) - Date.parse(a.date); });
    return list;
  }

  /** Куда ведёт «Написать»: контакт из поста → контакт поставщика → пост → канал. Никогда не t.me/+номер. */
  function writeHref(it, s) {
    var u = (it && it.contact) || (s && s.contact) || '';
    if (u && /^[A-Za-z][A-Za-z0-9_]{3,31}$/.test(u)) return { href: 'https://t.me/' + u, label: '@' + u, direct: true };
    if (it && /^https:\/\/t\.me\/[A-Za-z][\w]{3,}\/\d+$/.test(it.post || '')) return { href: it.post, label: '', direct: false };
    var ch = (it && it.channel) || (s && s.channel) || '';
    if (/^[A-Za-z][\w]{3,}$/.test(ch)) return { href: 'https://t.me/' + ch, label: '@' + ch, direct: false };
    return null;
  }

  /* ---- сохранённые поиски (только этот браузер) ---- */
  var SAVED = 'narynke_saved_searches', NOTIFY = 'narynke_notify';
  var SKEYS = ['q', 'market', 'cat', 'tp', 'opt', 'ver', 'min', 'max'];
  function searchParams(st) { var p = {}; SKEYS.forEach(function (k) { if (st[k]) p[k] = String(st[k]); }); return p; }
  function paramsKey(p) { return SKEYS.map(function (k) { return k + '=' + (p[k] || ''); }).join('&'); }
  function hasSearch(st) { return Object.keys(searchParams(st)).length > 0; }
  function savedList() { return loadList(SAVED); }
  function findSaved(st) { var k = paramsKey(searchParams(st)); return savedList().filter(function (x) { return paramsKey(x.p) === k; })[0] || null; }
  /** Новые = посты по запросу, которых не было в ленте при прошлом визите (по id, а не по времени: лента собирается раз в час). */
  function matchIds(items, p) { return queryFeed(items, p, { noPeriod: true, noCollapse: true }).map(function (it) { return it.id; }); }
  function saveSearch(st, label, items) {
    var a = savedList(), p = searchParams(st);
    if (!Object.keys(p).length) return null;
    var ex = findSaved(st); if (ex) return ex;
    var x = { id: 's' + Date.now().toString(36), label: label, p: p, seen: matchIds(items || [], p).slice(0, 800), seenAt: new Date().toISOString(), notified: 0 };
    a.unshift(x); saveList(SAVED, a.slice(0, 30)); return x;
  }
  function removeSaved(id) { saveList(SAVED, savedList().filter(function (x) { return x.id !== id; })); }
  function markSeen(id, items) { var a = savedList(); a.forEach(function (x) { if (x.id === id) { x.seen = matchIds(items || [], x.p).slice(0, 800); x.seenAt = new Date().toISOString(); x.notified = 0; } }); saveList(SAVED, a); }
  function setNotified(id, n) { var a = savedList(); a.forEach(function (x) { if (x.id === id) x.notified = n; }); saveList(SAVED, a); }
  function newCount(items, x) {
    var seen = {}; (x.seen || []).forEach(function (id) { seen[id] = 1; });
    var since = (Date.parse(x.seenAt) || 0) - 3 * 86400000;   // старые посты, выпавшие из «seen», новыми не считаем
    return queryFeed(items, x.p, { noPeriod: true, noCollapse: true }).filter(function (it) { return !seen[it.id] && Date.parse(it.date) > since; }).length;
  }
  function notifyOn() { try { return localStorage.getItem(NOTIFY) === '1'; } catch (e) { return false; } }
  function setNotify(on) { try { localStorage.setItem(NOTIFY, on ? '1' : '0'); } catch (e) {} }

  /** Мини-график цены: SVG-полилиния по точкам [дата, цена]. */
  function sparkline(points, w, h) {
    w = w || 280; h = h || 64;
    if (!points || points.length < 2) return '';
    var ps = points.map(function (p) { return +p[1]; }), mn = Math.min.apply(null, ps), mx = Math.max.apply(null, ps), span = mx - mn || 1;
    var step = (w - 16) / (points.length - 1);
    var xy = ps.map(function (v, i) { return [8 + i * step, h - 8 - (v - mn) / span * (h - 16)]; });
    var line = xy.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
    var dots = xy.map(function (p) { return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3"/>'; }).join('');
    return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" width="100%" height="' + h + '" role="img" aria-label="График цены"><polyline points="' + line + '"/>' + dots + '</svg>';
  }

  function initials(name) {
    var p = String(name || '?').trim().split(/\s+/).filter(Boolean);
    var a = (p[0] || '?').charAt(0);
    var b = p.length > 1 ? p[1].charAt(0) : ((p[0] || '').charAt(1) || '');
    return (a + b).toUpperCase();
  }
  function parsePlace(pavilion) {
    var s = String(pavilion || '');
    var corp = '', line = '', stall = s;
    var m = s.match(/корпус\s*([0-9A-ZА-Я]+)/i);
    if (m) corp = m[1].toUpperCase();
    m = s.match(/лини[яи]\s*([0-9A-ZА-Я\-]+)/i);
    if (m) line = m[1].toUpperCase();
    return { corp: corp, line: line, raw: s, key: (corp || 'я') + '|' + (line || 'я') + '|' + s };
  }
  function sortRoute(suppliers) {
    return (suppliers || []).slice().sort(function (a, b) {
      var ma = (a.markets && a.markets[0]) || '', mb = (b.markets && b.markets[0]) || '';
      if (ma !== mb) return ma.localeCompare(mb, 'ru');
      var pa = parsePlace(a.pavilion), pb = parsePlace(b.pavilion);
      return pa.corp.localeCompare(pb.corp, 'ru', { numeric: true }) || pa.line.localeCompare(pb.line, 'ru', { numeric: true }) || pa.raw.localeCompare(pb.raw, 'ru', { numeric: true }) || a.name.localeCompare(b.name, 'ru');
    });
  }
  function writeText(it, S) {
    var price = '';
    if (it.priceMin != null) {
      var p = Number(it.priceMin).toLocaleString('ru-RU') + (it.priceMax && it.priceMax !== it.priceMin ? '–' + Number(it.priceMax).toLocaleString('ru-RU') : '') + ' ₽';
      price = String(S.write.pricePart).replace('{цена}', p);
    }
    var place = it.pavilion ? String(S.write.placePart).replace('{место}', it.pavilion) : '';
    var market = (it.markets && it.markets[0]) || 'рынка';
    return String(S.write.template)
      .replace('{товар}', displayTitle(it) || 'товар')
      .replace('{цена}', price)
      .replace('{рынок}', market)
      .replace('{место}', place);
  }
  function activeAgo(iso, S) {
    if (!iso) return '';
    var h = hoursAgo(iso);
    if (h < 24) return 'активен сегодня';
    var d = Math.max(1, Math.round(h / 24));
    return 'активен ' + d + (d === 1 ? ' день' : (d > 1 && d < 5 ? ' дня' : ' дней')) + ' назад';
  }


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
        return isFinite(code) ? String.fromCharCode(code) : '';
      });
  }
  var SERVICE_WORD = /^(?:new|новинк[аиу]?|нова[яю]\s+коллекци[яию]|новы[йе]\s+цвет(?:а|ов)?|hit|хит(?:\s+сезона)?|sale|акци[яи]|top|топ|best|super|супер(?:\s+распродажа)?|must\s*have|in\s*stock|в\s*наличии|promo|промо|hot|collection|коллекци[яию]|распродажа|предзаказ|exclusive|эксклюзив|advert)(?=$|[^А-Яа-яA-Za-z0-9])/i;
  var LEAD_EMOJI = /^(?:\p{Extended_Pictographic}|\p{Emoji_Presentation}|\p{Emoji_Modifier}|\p{Emoji_Modifier_Base}|\p{Emoji_Component}|[\u200d\ufe0f\u20e3\u00a9\u00ae\u203c-\u3299\u2300-\u23ff\u2500-\u27bf])+/u;
  var LEAD_HASH = /^#[\wА-Яа-яЁё0-9_]+/u;
  var LEAD_PUNCT = /^[\s|*·•●○▪▸►\-–—_~^+=.,:;!¡?¿/\\'"`«»“”()[\]{}]+/u;
  var TRAIL_EMOJI = /(?:\p{Extended_Pictographic}|\p{Emoji_Presentation}|[\u200d\ufe0f\u20e3])+$/u;
  function stripLeadingNoise(s) {
    var t = decodeEntities(String(s || '')).replace(/\s+/g, ' ').trim();
    for (var i = 0; i < 24 && t; i++) {
      var prev = t;
      t = t.replace(LEAD_EMOJI, '').replace(LEAD_HASH, '').replace(SERVICE_WORD, '').replace(LEAD_PUNCT, '').trim();
      if (t === prev) break;
    }
    return t.replace(TRAIL_EMOJI, '').replace(LEAD_PUNCT, '').trim();
  }
  function isMeaningfulTitle(s) { return /[A-Za-zА-Яа-яЁё]{2,}/.test(String(s || '')); }
  function truncateTitle(s, max) {
    max = max || 90; s = String(s || '');
    if (s.length <= max) return s;
    var cut = s.slice(0, max - 1), sp = cut.lastIndexOf(' ');
    return (sp > 40 ? cut.slice(0, sp) : cut) + '…';
  }
  function titleFallback(category, supplierName) {
    var cat = String(category || '').split(/[;|/]/)[0].split(':')[0].trim();
    var name = String(supplierName || '').trim();
    if (cat && name) return truncateTitle(cat, 48) + ' · ' + name;
    return cat || name || '';
  }
  function displayTitle(it) {
    it = it || {};
    var fb = titleFallback(it.category, it.supplierName || it.channel);
    var fromText = (function () {
      var lines = decodeEntities(String(it.text || '')).split(/\n+/).map(function (s) { return s.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
      for (var i = 0; i < lines.length; i++) {
        var s = stripLeadingNoise(lines[i]);
        if (isMeaningfulTitle(s)) return truncateTitle(s);
      }
      return '';
    })();
    if (fromText) return fromText;
    var cleaned = stripLeadingNoise(it.title || '');
    if (isMeaningfulTitle(cleaned)) return truncateTitle(cleaned);
    return fb || 'Товар';
  }

  root.FeedUI = {
    favPosts: favPosts, favSups: favSups, hasPost: hasPost, hasSup: hasSup,
    togglePost: togglePost, toggleSup: toggleSup,
    hoursAgo: hoursAgo, timeBadge: timeBadge2, updatedLabel: updatedLabel,
    periodCutoff: periodCutoff, daySection: daySection, sectionLabel: sectionLabel,
    queryFeed: queryFeed, matches: matches, displayTitle: displayTitle, initials: initials,
    TYPES: TYPES, popularTypes: popularTypes, matchType: matchType, isTrusted: isTrusted, itemTrusted: itemTrusted,
    groupOf: groupOf, groupOffers: groupOffers, writeHref: writeHref, sparkline: sparkline,
    searchParams: searchParams, hasSearch: hasSearch, savedList: savedList, findSaved: findSaved, saveSearch: saveSearch,
    removeSaved: removeSaved, markSeen: markSeen, setNotified: setNotified, newCount: newCount, notifyOn: notifyOn, setNotify: setNotify,
    parsePlace: parsePlace, sortRoute: sortRoute, writeText: writeText, activeAgo: activeAgo
  };
})(typeof window !== 'undefined' ? window : this);
