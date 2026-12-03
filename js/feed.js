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
    if (period === 'today') return sod;
    if (period === '3d') return sod - 2 * 86400000;
    if (period === '7d' || period === 'week') return sod - 6 * 86400000;
    return 0;
  }
  function queryFeed(items, st) {
    items = items || [];
    var q = (st.q || '').trim();
    var qn = q ? (window.Core && Core.normText ? Core.normText(q) : q.toLowerCase()) : '';
    var cut = periodCutoff(st.period || '7d');
    var min = st.min ? +st.min : 0;
    var max = st.max ? +st.max : 0;
    var out = [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (cut && it.date && Date.parse(it.date) < cut) continue;
      if (st.market && (it.markets || []).indexOf(st.market) < 0) continue;
      if (st.cat && it.category !== st.cat) continue;
      if (st.opt && !it.wholesale) continue;
      if (min && (it.priceMin == null || it.priceMin < min) && (it.priceMax == null || it.priceMax < min)) continue;
      if (max && it.priceMin != null && it.priceMin > max) continue;
      if (qn) {
        var hay = ((it.title || '') + ' ' + (it.text || '') + ' ' + (it.supplierName || '') + ' ' + (it.category || ''));
        hay = window.Core && Core.normText ? Core.normText(hay) : hay.toLowerCase();
        if (hay.indexOf(qn) < 0) continue;
      }
      out.push(it);
    }
    var sort = st.sort || 'new';
    out.sort(function (a, b) {
      if (sort === 'asc') return (a.priceMin == null ? 1 : 0) - (b.priceMin == null ? 1 : 0) || (a.priceMin || 0) - (b.priceMin || 0);
      if (sort === 'desc') return (a.priceMin == null ? 1 : 0) - (b.priceMin == null ? 1 : 0) || (b.priceMin || 0) - (a.priceMin || 0);
      return Date.parse(b.date || 0) - Date.parse(a.date || 0);
    });
    return out;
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
      .replace('{товар}', it.title || 'товар')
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

  root.FeedUI = {
    favPosts: favPosts, favSups: favSups, hasPost: hasPost, hasSup: hasSup,
    togglePost: togglePost, toggleSup: toggleSup,
    hoursAgo: hoursAgo, timeBadge: timeBadge2, updatedLabel: updatedLabel,
    periodCutoff: periodCutoff, queryFeed: queryFeed, initials: initials,
    parsePlace: parsePlace, sortRoute: sortRoute, writeText: writeText, activeAgo: activeAgo
  };
})(typeof window !== 'undefined' ? window : this);
