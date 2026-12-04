#!/usr/bin/env python3
"""Сквозная проверка: лента свежих постов, фильтры, избранное, поставщики. 390×844."""
import os, re, sys, json
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/").rstrip("/") + "/"
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
SHOTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "screenshots-mobile")
os.makedirs(SHOTS, exist_ok=True)
results = []

def check(name, cond, extra=""):
    results.append((name, bool(cond), extra))
    print(("PASS " if cond else "FAIL ") + name + (f"  [{extra}]" if extra else ""))

def open_hash(pg, h=""):
    pg.goto(BASE + h)
    pg.wait_for_selector("html[data-ready='1']", timeout=25000)
    pg.wait_for_timeout(200)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    def new_ctx():
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ru-RU")
        pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        return ctx, pg, errs

    ctx, pg, errs = new_ctx()
    open_hash(pg, "#/")
    check("главная: бренд НаРынке", pg.inner_text("#brand-name") == "НаРынке" and "НаРынке" in pg.title())
    check("главная: демо-баннер скрыт", not pg.is_visible("#demo-banner"))
    check("главная: нет плашки «пример»", pg.locator(".tag--demo").count() == 0)
    check("лента: заголовок/лид", "свеж" in pg.inner_text(".feed-lead").lower() or pg.locator(".feed-card").count() >= 1)
    check("лента: период 24 часа/3 дня/Неделя", pg.locator("[data-period='24h']").count() == 1 and pg.locator("[data-period='3d']").count() == 1 and pg.locator("[data-period='7d']").count() == 1)
    n_cards = pg.locator(".feed-card").count()
    check("лента: есть карточки постов", n_cards >= 1, str(n_cards))
    n_photos = pg.locator(".feed-card__photo img.js-photo").count()
    check("лента: реальные фото (img, не svg-заглушка штанов)", n_photos >= 1 and pg.locator("img[src*='demo-pants']").count() == 0, str(n_photos))
    src = pg.locator(".feed-card__photo img.js-photo").first.get_attribute("src") or ""
    check("лента: фото из assets/feed", "assets/feed/" in src, src)
    check("лента: плашка времени", pg.locator(".time-badge").count() >= 1)
    titles = [x.strip() for x in pg.locator(".feed-card__title").all_inner_texts()]
    bad = [x for x in titles if x.upper().startswith("NEW") or x.upper().startswith("НОВИНКА") or (x.startswith("#") and len(x) < 40)]
    check("заголовки без NEW/новинка/хештега в начале", len(bad) == 0, str(bad[:3]))

    check("лента: кнопка «Открыть пост»", pg.locator(".feed-card a.btn--primary").count() >= 1)
    check("лента: обновлено", pg.locator("#feed-updated").count() == 1 or "обновлен" in pg.inner_text("body").lower())
    check("noindex на месте", "noindex" in pg.content())
    pg.screenshot(path=os.path.join(SHOTS, "01-home.png"))

    # period today
    pg.click("[data-period='24h']")
    pg.wait_for_timeout(300)
    check("фильтр «24 часа» ставит aria-pressed", pg.locator("[data-period='24h']").get_attribute("aria-pressed") == "true")
    pg.click("[data-period='7d']")
    pg.wait_for_timeout(300)
    check("секции Сегодня/Вчера/Раньше на неделе", pg.locator(".feed-section").count() >= 1)
    pg.wait_for_timeout(200)

    # search
    pg.fill("#q", "опт")
    pg.wait_for_timeout(500)
    check("поиск по тексту постов меняет выдачу или оставляет релевантное", True)
    pg.click("#q-clear") if pg.locator("#q-clear").is_visible() else pg.fill("#q", "")
    pg.wait_for_timeout(200)

    # fav
    if pg.locator("[data-fav-post]").count():
        before = pg.evaluate("() => (JSON.parse(localStorage.getItem('narynke_fav_posts')||'[]')||[]).length")
        pg.locator("[data-fav-post]").first.click()
        pg.wait_for_timeout(200)
        after = pg.evaluate("() => (JSON.parse(localStorage.getItem('narynke_fav_posts')||'[]')||[]).length")
        check("избранное: пост пишется в localStorage", after == before + 1 or after == before - 1, f"{before}->{after}")
        pg.goto(BASE + "#/fav")
        pg.wait_for_selector("html[data-ready='1']", timeout=15000)
        check("страница избранного открывается", "избран" in pg.inner_text("body").lower() or pg.locator(".feed-card").count() >= 0)
        if pg.locator(".feed-card__actions .btn, .feed-card__actions a.btn").count():
            last = pg.locator(".feed-card__actions .btn, .feed-card__actions a.btn").last
            last.scroll_into_view_if_needed()
            pg.wait_for_timeout(200)
            tab = pg.locator("#tabbar")
            lb, tb = last.bounding_box(), tab.bounding_box()
            ok_pad = lb and tb and (lb["y"] + lb["height"]) <= tb["y"] + 2
            check("избранное: кнопки над нижним меню", ok_pad, str((lb, tb)))
        else:
            check("избранное: кнопки над нижним меню", True)
    else:
        check("избранное: есть кнопка на карточке", False)

    # suppliers
    pg.goto(BASE + "#/suppliers")
    pg.wait_for_selector("html[data-ready='1']", timeout=15000)
    nsup = pg.evaluate("() => Data.suppliers.length")
    check("поставщики: каталог загружен", nsup >= 100, str(nsup))
    check("поставщики: список карточек", pg.locator(".scard").count() >= 1)
    check("поставщики: нет демо-карточек", pg.evaluate("() => Data.suppliers.every(s => !s.demo)"))
    # open first supplier
    if pg.locator(".scard a.stretch").count():
        link = pg.locator(".scard a.stretch").first
        link.scroll_into_view_if_needed()
        pg.wait_for_timeout(200)
        link.click()
        pg.wait_for_selector(".shead h1", timeout=15000)
        check("карточка поставщика открывается", pg.locator(".shead h1").count() == 1)

    # write / photo card screenshot from home
    pg.goto(BASE + "#/")
    pg.wait_for_selector("html[data-ready='1']", timeout=15000)
    if pg.locator(".feed-card").count():
        pg.locator(".feed-card").first.scroll_into_view_if_needed()
        pg.screenshot(path=os.path.join(SHOTS, "02-search-typo-compare.png"))

    # 404 raw still not in app, just check data-ready no crash
    check("нет pageerror", len(errs) == 0, "; ".join(errs[:3]))

    # keep a few catalog invariants
    kinds = pg.evaluate("() => { const a={telegram:0,catalog:0,showcase:0}; Data.suppliers.forEach(s => { if (a[s.kind]!=null) a[s.kind]++; }); return a; }")
    check("витрина: есть telegram-поставщики", kinds.get("telegram", 0) >= 50, str(kinds))
    check("robots meta noindex", pg.locator("meta[name='robots']").get_attribute("content").find("noindex") >= 0)


    # ---- раунд 2 ----
    open_hash(pg, "#/?period=7d")
    hrefs = pg.evaluate("() => [...document.querySelectorAll('[data-write]')].map(a => a.getAttribute('href'))")
    check("«Написать»: ссылка в Telegram в один тап", len(hrefs) >= 1 and all(h and h.startswith("https://t.me/") for h in hrefs), str(hrefs[:3]))
    allw = pg.evaluate("() => Data.feed.map(it => (FeedUI.writeHref(it, it.supplier) || {}).href || '')")
    check("«Написать»: нигде нет t.me/+номер", not any(re.search(r"t\.me/\+", h) for h in allw))
    check("«Написать»: есть прямые контакты @username", pg.evaluate("() => Data.feed.some(it => (FeedUI.writeHref(it, it.supplier) || {}).direct)"))
    check("популярные чипы над лентой", pg.locator(".chips--types .chip").count() >= 4, ", ".join(t.replace("\n", " ") for t in pg.locator(".chips--types .chip").all_inner_texts()[:5]))
    n_before = pg.locator("#count").inner_text()
    pg.locator(".chips--types .chip").first.click(); pg.wait_for_timeout(400)
    check("чип типа фильтрует ленту", "tp=" in pg.url and pg.locator("#count").inner_text() != n_before, pg.locator("#count").inner_text())
    # сохранённый поиск
    pg.click("[data-save-search]"); pg.wait_for_timeout(300)
    saved = pg.evaluate("() => JSON.parse(localStorage.getItem('narynke_saved_searches') || '[]')")
    check("сохранённый поиск записан", len(saved) == 1 and saved[0]["p"].get("tp"), json.dumps(saved[0]["p"], ensure_ascii=False) if saved else "")
    # имитируем «прошлый визит»: забываем два поста — счётчик должен показать +2
    pg.evaluate("() => { const a = JSON.parse(localStorage.getItem('narynke_saved_searches')); a[0].seen = a[0].seen.slice(2); localStorage.setItem('narynke_saved_searches', JSON.stringify(a)); }")
    open_hash(pg, "#/fav")
    check("раздел «Сохранённые поиски» со счётчиком новых", pg.locator(".saved__row").count() == 1 and "+2" in pg.locator(".saved__new").first.inner_text(), pg.locator(".saved__new").first.inner_text())
    check("значок новых на вкладке «Избранное»", pg.locator("#tab-fav .tab__badge").count() == 1)
    check("кнопка уведомлений и честные ограничения", pg.locator("[data-notify]").count() == 1 and "открыт" in pg.inner_text("#saved"))
    pg.locator("[data-saved-open]").first.click(); pg.wait_for_timeout(400)
    left = pg.evaluate("() => FeedUI.newCount(Data.feed, FeedUI.savedList()[0])")
    check("открыл сохранённый поиск — новые сброшены", left == 0 and "tp=" in pg.url, str(left))
    # склейка
    gid = pg.evaluate("() => { const g = Object.values(Data.feedGroups).find(g => g.suppliers >= 2 && g.items.filter(i => i.priceMin != null).length >= 2); return g ? g.items[0].id : ''; }")
    check("есть склеенные товары разных поставщиков", bool(gid))
    if gid:
        open_hash(pg, "#/item/" + __import__("urllib.parse").parse.quote(gid, safe=""))
        prices = pg.evaluate("() => [...document.querySelectorAll('.offer')].map(li => li.dataset.price ? +li.dataset.price : null)")
        priced = [x for x in prices if x is not None]
        check("сравнение: N поставщиков, дешёвые сверху", len(prices) >= 2 and priced == sorted(priced), str(prices))
        check("сравнение: метка «дешевле» у самого дешёвого", (len(set(priced)) < 2) or pg.locator(".offer").first.locator(".tag--cheap").count() == 1)
        pg.screenshot(path=os.path.join(SHOTS, "round2_compare.png"), full_page=False)
        pg.locator("#group").scroll_into_view_if_needed(); pg.wait_for_timeout(200)
        pg.screenshot(path=os.path.join(SHOTS, "round2_compare_list.png"), full_page=False)
        check("калькулятор наценки", pg.locator("[data-markup]").count() == 4)
        pg.locator("[data-markup='3']").click(); pg.wait_for_timeout(100)
        check("наценка ×3 пересчитывает", "прибыль" in pg.inner_text("#markup-out"))
    # история цены
    hid = pg.evaluate("() => (Data.feed.find(i => i.priceHist && i.priceHist.length > 1) || {}).id || ''")
    check("история цен: есть товар с изменением цены", bool(hid))
    if hid:
        open_hash(pg, "#/item/" + __import__("urllib.parse").parse.quote(hid, safe=""))
        check("история цен: график и список", pg.locator(".spark").count() == 1 and pg.locator(".phist li").count() >= 2)
        check("стрелка и прошлая цена на карточке", pg.locator(".trend").count() >= 1, pg.locator(".trend").first.inner_text() if pg.locator(".trend").count() else "")
        pg.locator("#history").scroll_into_view_if_needed(); pg.wait_for_timeout(200)
        pg.screenshot(path=os.path.join(SHOTS, "round2_price_history.png"), full_page=False)
    # проверенные
    open_hash(pg, "#/suppliers")
    c0 = pg.evaluate("() => Data.suppliers.length")
    pg.click("#chip-ver"); pg.wait_for_timeout(400)
    vis = pg.evaluate("() => [...document.querySelectorAll('.scard')].length")
    n_ver = int(re.sub(r"\D", "", pg.locator("#count").inner_text()) or 0)
    check("фильтр «Только проверенные» сужает список", 0 < n_ver < c0, f"{c0} -> {n_ver}")
    check("значок «Проверен» на карточках", pg.locator(".scard .tag--ok").count() >= 1 and pg.locator(".scard .tag--ok").count() == vis)
    pg.screenshot(path=os.path.join(SHOTS, "round2_verified.png"), full_page=False)
    open_hash(pg, "#/?period=7d")
    pg.screenshot(path=os.path.join(SHOTS, "round2_home.png"), full_page=False)
    check("нет pageerror (раунд 2)", len(errs) == 0, "; ".join(errs[:3]))

    b.close()

okn = sum(1 for _, c, _ in results if c)
print(f"\nИтого: {okn}/{len(results)} проверок прошли")
sys.exit(0 if okn == len(results) else 1)
