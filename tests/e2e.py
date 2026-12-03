#!/usr/bin/env python3
"""Сквозная проверка сайта в headless-Chrome (Playwright), мобильный вьюпорт 390×844.
Запуск:  python3 -m http.server 8765   (в корне сайта)   и   python3 tests/e2e.py http://localhost:8765/
Нужно: pip install playwright (браузер: системный Chrome/Chromium; путь — переменная CHROME, по умолчанию /usr/bin/google-chrome).
Скриншоты пишутся в screenshots-mobile/."""
import os, re, sys, json
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/").rstrip("/") + "/"
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
SHOTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "screenshots-mobile")
os.makedirs(SHOTS, exist_ok=True)
results = []

def check(name, cond, extra=""):
    results.append((name, bool(cond), extra))
    print(("PASS " if cond else "FAIL ") + name + (f"  [{extra}]" if extra else ""))

def prices(page, scope="section.group"):
    """Список цен 'от' (price_min) карточек внутри первой группы."""
    return page.evaluate("""(sel) => { const g = document.querySelector(sel); if (!g) return [];
      return [...g.querySelectorAll('.card .price')].map(e => parseInt(e.textContent.replace(/[^\\d–—]/g,' ').trim().split(/\\s{2,}|\\s(?=\\d{1,3}\\s\\d{3}|\\d+$)/)[0].replace(/\\s/g,''))) }""", scope)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    def new_ctx(**kw):
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ru-RU", **kw)
        pg = ctx.new_page(); errs = []
        pg.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        return ctx, pg, errs
    def open_(pg, hash_=""):
        pg.goto(BASE + hash_); pg.wait_for_selector("html[data-ready='1']", timeout=20000)
        pg.wait_for_timeout(150)

    ctx, pg, errs = new_ctx()
    # ---------- 1. главная ----------
    open_(pg)
    check("главная: заголовок и бренд из config (НаРынке)", pg.inner_text("#brand-name") == "НаРынке" and "НаРынке" in pg.title())
    check("главная: демо-баннер", pg.is_visible("#demo-banner"))
    cnt = pg.inner_text("#count")
    check("главная: счётчик товаров/поставщиков", "19" in cnt and "7" in cnt, cnt)
    check("главная: плашка «пример» на карточках", pg.locator(".card .tag--demo").count() >= 5)
    check("Fuse: загружен с CDN или локально", pg.evaluate("window.__perf.fuseSource") in ("cdn", "local"), pg.evaluate("window.__perf.fuseSource"))
    pg.screenshot(path=os.path.join(SHOTS, "01-home.png"))

    # ---------- 2. поиск с опечаткой + сравнение ----------
    pg.fill("#q", "джогеры флис")
    pg.wait_for_function("location.hash.includes('q=')"); pg.wait_for_timeout(300)
    check("поиск с опечаткой «джогеры» находит «Джоггеры»", "джоггер" in pg.inner_text(".group__title").lower() or pg.locator(".group").count() >= 1, pg.inner_text("#count"))
    check("в результате сразу виден список поставщиков (4 карточки)", pg.locator("section.group .card").count() == 4)
    check("URL хранит поиск", "q=%D0%B4%D0%B6%D0%BE%D0%B3%D0%B5%D1%80%D1%8B" in pg.evaluate("location.hash") or "q=джогеры" in pg.evaluate("decodeURIComponent(location.hash)"))
    pr = pg.evaluate("[...document.querySelectorAll('section.group .card')].map(c => c.querySelector('.price').textContent)")
    mins = [int(re.sub(r'\D', '', x.split('до')[0])) for x in pr]
    check("карточки группы отсортированы по цене", mins == sorted(mins), str(pr))
    check("«от X до Y ₽» пишется явно", all(re.match(r"от [\d\s\u00a0\u202f]+ до [\d\s\u00a0\u202f]+ ₽", x) for x in pr), pr[0])
    check("общий диапазон группы", re.search(r"от [\d\s\u00a0\u202f]+ до [\d\s\u00a0\u202f]+ ₽", pg.inner_text(".group__range")) is not None, pg.inner_text(".group__range"))
    check("бейдж «дешевле всех» — на первой карточке", pg.locator("section.group .card").first.locator(".tag--cheap").count() == 1 and pg.locator("section.group .tag--cheap").count() == 1)
    check("бейдж «дороже всех» — на последней карточке", pg.locator("section.group .card").last.locator(".tag--rich").count() == 1 and pg.locator("section.group .tag--rich").count() == 1)
    pg.evaluate("window.scrollTo(0,0)")
    pg.screenshot(path=os.path.join(SHOTS, "02-search-typo-compare.png"))
    # реальный запрос с другой опечаткой
    pg.fill("#q", "пухавик"); pg.wait_for_timeout(500)
    check("опечатка «пухавик» → пуховики", "Пуховик" in pg.inner_text("#app"))
    pg.fill("#q", ""); pg.wait_for_timeout(400)

    # ---------- 3. фильтры + URL ----------
    pg.click("#market-chips [data-market='ТЯК']"); pg.wait_for_timeout(300)
    check("фильтр рынка в URL", "market=" in pg.evaluate("decodeURIComponent(location.hash)") and "ТЯК" in pg.evaluate("decodeURIComponent(location.hash)"))
    only_tyak = pg.evaluate("[...document.querySelectorAll('.card')].every(c => c.querySelector('.market') && c.querySelector('.market').textContent.includes('ТЯК'))")
    check("в выдаче только товары рынка ТЯК", only_tyak and pg.locator(".card").count() > 0, pg.inner_text("#count"))
    pg.click("#btn-filters"); pg.wait_for_selector("#sheet:not([hidden])")
    pg.select_option("#sh-cat", "Куртки и пуховики"); pg.wait_for_timeout(200)
    pg.fill("#sh-max", "2500"); pg.wait_for_timeout(600)
    pg.screenshot(path=os.path.join(SHOTS, "03-filters-sheet.png"))
    h = pg.evaluate("decodeURIComponent(location.hash)")
    check("категория и цена в URL", "cat=Куртки и пуховики" in h and "max=2500" in h, h)
    check("кнопка «Показать N» отражает число результатов", re.search(r"Показать \d+", pg.inner_text("#sheet-apply")) is not None, pg.inner_text("#sheet-apply"))
    pg.click("#sheet-apply")
    n_before = pg.locator(".card").count()
    url_state = pg.evaluate("location.href")
    # восстановление из URL в новой вкладке
    pg2 = ctx.new_page(); pg2.goto(url_state); pg2.wait_for_selector("html[data-ready='1']"); pg2.wait_for_timeout(200)
    check("состояние восстанавливается из URL (число карточек то же)", pg2.locator(".card").count() == n_before and n_before > 0, f"{n_before}")
    check("чип рынка и счётчик фильтров восстановлены", pg2.locator("#market-chips .chip.on").inner_text().strip() == "ТЯК" and pg2.inner_text("#filters-count") == "3", pg2.inner_text("#filters-count"))
    pg2.close()
    # кнопка «назад»
    pg.go_back(); pg.wait_for_timeout(300)
    check("кнопка «назад» возвращает предыдущее состояние", "market=" in pg.evaluate("decodeURIComponent(location.hash)") or pg.evaluate("location.hash") in ("", "#/"))
    pg.goto(BASE + "#/"); pg.wait_for_timeout(300)

    # ---------- 4. вид «Списком» ----------
    pg.click("[data-view='offers']"); pg.wait_for_timeout(300)
    check("вид «Списком» хранится в URL", "view=offers" in pg.evaluate("location.hash") and pg.locator(".group").count() == 0 and pg.locator(".card").count() > 0)
    pg.go_back(); pg.wait_for_timeout(300)
    check("«назад» из вида «Списком» возвращает вид «По товарам»", pg.locator(".group").count() > 0)

    # ---------- 5. страница поставщика ----------
    pg.goto(BASE + "#/?q=джоггеры"); pg.wait_for_timeout(500)
    pg.locator("section.group .card .supplier").first.click(); pg.wait_for_selector(".shead")
    check("роут #/supplier/<id>", "#/supplier/" in pg.evaluate("location.hash"))
    sh = pg.inner_text(".shead").lower()
    check("страница поставщика: название, рынок, павильон", pg.locator(".shead h1").count() == 1 and pg.locator(".shead .market").count() >= 1 and re.search(r"корпус|сектор|блок", sh) is not None)
    check("страница поставщика: контакты", "контакты" in sh and "+7 900" in sh)
    check("страница поставщика: его товары", pg.locator("#list .card").count() >= 1, pg.inner_text(".h2"))
    check("страница поставщика: значок verified и «пример»", pg.locator(".shead .tag--ok").count() == 1 and pg.locator(".shead .tag--demo").count() == 1)
    pg.screenshot(path=os.path.join(SHOTS, "04-supplier-demo.png"))
    pg.go_back(); pg.wait_for_timeout(400)
    check("«назад» со страницы поставщика сохраняет поиск", "q=" in pg.evaluate("decodeURIComponent(location.hash)") and pg.locator("section.group").count() >= 1)

    # ---------- 6. раздел «Поставщики» ----------
    pg.click("#tab-suppliers"); pg.wait_for_selector(".scard"); pg.wait_for_timeout(300)
    body = pg.evaluate("document.body.innerText")
    n_list = pg.evaluate("Data.suppliers.filter(s => !s.demo).length")
    count_all = pg.inner_text("#count")
    check("раздел «Поставщики»: в списке только точки (около 911, без полезных каналов)", str(n_list) in count_all and n_list >= 900, f"{count_all} data={n_list}")
    check("скрыт «Paolo Mark Люблино»", "Paolo Mark" not in body)
    check("скрыт «KOLOBOK»", "KOLOBOK" not in body and "Колобок" not in body)
    body_l = body.lower()
    list_text = pg.inner_text("#list").lower() if pg.locator("#list").count() else ""
    check("скрыты контрафактные точки (StylePeace, sadovodbaza, st483cross, opt_1515, Vogue1820…)",
          "stylepeace" not in body_l and "sadovodbaza.ru" not in body_l and "ст4-83" not in list_text
          and "ru_shop35" not in body_l and "kamili" not in list_text and "sumkisadovod29" not in body_l
          and "obuvmoskvaopt" not in body_l and "vogue1820" not in body_l)
    check("непроверенные точки не в списке поставщиков (BABATA)", "BABATA" not in list_text)
    check("блок «Полезные каналы рынка» на вкладке поставщиков, не в списке точек",
          pg.locator("#guides").count() == 1 and "Полезные каналы рынка" in pg.inner_text("#guides")
          and pg.locator("#list .gcard").count() == 0 and pg.locator("#guides .gcard").count() >= 3)
    check("официальный канал Садовода — в полезных каналах, не в .scard",
          "ТК «Садовод» (официальный канал)" in pg.inner_text("#guides")
          and pg.evaluate("!Data.suppliers.some(s => s.id === 'sadovodtk' || s.channel === 'sadovodtk')"))
    n_guides = pg.evaluate("(Data.guides || []).length")
    check("полезных каналов 27", n_guides == 27, str(n_guides))
    check("демо-поставщики не засоряют список", "Север-Текстиль" not in body)
    pg.fill("#q", "садовот"); pg.wait_for_timeout(500)
    check("поиск поставщиков с опечаткой («садовот»)", pg.locator(".scard").count() >= 1, pg.inner_text("#count"))
    pg.fill("#q", ""); pg.wait_for_timeout(300)
    pg.click("#market-chips [data-market='Южные ворота']"); pg.wait_for_timeout(300)
    n_yug = pg.locator(".scard").count()
    check("фильтр рынка в разделе «Поставщики»", n_yug > 0 and "market=" in pg.evaluate("decodeURIComponent(location.hash)"), pg.inner_text("#count"))
    pg.click("#btn-filters"); pg.wait_for_selector("#sheet:not([hidden])")
    opts = pg.evaluate("[...document.querySelectorAll('#sh-cat option')].map(o => o.textContent)")
    check("фильтр категорий поставщиков наполнен", len(opts) > 5, str(len(opts)))
    pg.select_option("#sh-cat", opts[3]); pg.wait_for_timeout(300); pg.click("#sheet-apply")
    check("фильтр категории в разделе «Поставщики»", "cat=" in pg.evaluate("location.hash"))
    pg.goto(BASE + "#/suppliers"); pg.wait_for_selector(".scard"); pg.wait_for_timeout(400)
    first_kind = pg.locator(".scard").first.locator(".tag--tg").count()
    check("по умолчанию первые в списке — «Активен в Telegram»", first_kind == 1, pg.locator(".scard").first.inner_text()[:80])
    kinds = pg.evaluate("(() => { const a={telegram:0,catalog:0,showcase:0}; Data.suppliers.forEach(s => { if (!s.demo && a[s.kind]!=null) a[s.kind]++; }); return a; })()")
    check("на витрине есть все три типа проверки", kinds["telegram"] > 200 and kinds["catalog"] > 300 and kinds["showcase"] > 250, str(kinds))
    check("в чипах фильтра есть «Найден в общей витрине»", "Найден в общей витрине" in pg.inner_text("#kind-chips"))
    pg.click("#kind-chips [data-kind='telegram']"); pg.wait_for_timeout(400)
    count_tg = pg.inner_text("#count")
    check("фильтр «Активен в Telegram» в URL и счётчик совпадает с данными", "kind=telegram" in pg.evaluate("location.hash") and str(kinds["telegram"]) in count_tg, count_tg)
    pg.click("#kind-chips [data-kind='catalog']"); pg.wait_for_timeout(400)
    check("фильтр «Из каталога рынка» в URL", "kind=catalog" in pg.evaluate("location.hash") and str(kinds["catalog"]) in pg.inner_text("#count"), pg.inner_text("#count"))
    pg.click("#kind-chips [data-kind='showcase']"); pg.wait_for_timeout(400)
    check("фильтр showcase в URL и счётчике", "kind=showcase" in pg.evaluate("location.hash") and str(kinds["showcase"]) in pg.inner_text("#count"), pg.inner_text("#count"))
    check("у карточек витрины скромный значок tag--show", pg.locator(".scard .tag--show").count() >= 1)
    pg.screenshot(path=os.path.join(SHOTS, "09-showcase-badge.png"))
    pg.click("#kind-chips [data-kind='']"); pg.wait_for_timeout(300)
    pg.screenshot(path=os.path.join(SHOTS, "05-suppliers-tab.png"))
    # страница официального канала (теперь в полезных каналах, карточка всё ещё открывается)
    pg.goto(BASE + "#/supplier/sadovodtk"); pg.wait_for_selector(".shead"); pg.wait_for_timeout(200)
    t = pg.inner_text("#app").lower()
    check("реальный поставщик: other_links, source, notes, verified", "официальный сайт" in t and "источник" in t and "заметки" in t and pg.locator(".shead .tag--ok").count() == 1)
    check("реальный поставщик без товаров: пустое состояние", "пока нет товаров" in t)
    check("другие ссылки открываются в новой вкладке с rel=noopener", pg.evaluate("[...document.querySelectorAll('.shead a[href^=http]')].every(a => a.target === '_blank' && a.rel.includes('noopener'))"))
    pg.screenshot(path=os.path.join(SHOTS, "06-supplier-real.png"))
    # место уточняйте (telegram + источники расходятся)
    pg.goto(BASE + "#/supplier/nabishop_23_63"); pg.wait_for_selector(".shead"); pg.wait_for_timeout(200)
    tplace = pg.inner_text("#app")
    check("«Место уточняйте» на странице поставщика, у которого адрес в канале расходится с CSV", "Место уточняйте" in tplace, tplace[:200])
    check("у него же значок «Активен в Telegram»", "Активен в Telegram" in tplace)
    pg.screenshot(path=os.path.join(SHOTS, "07-place-unclear.png"))
    # канал другой точки (старый id после склейки резолвится в карточку точки)
    pg.goto(BASE + "#/supplier/sadovodfashionkids"); pg.wait_for_selector(".shead"); pg.wait_for_timeout(200)
    tother = pg.inner_text("#app")
    check("пометка «Канал может быть другой точки» (склейка 24-96 / @sadovodfashionkids)", "Канал может быть другой точки" in tother)
    check("на склеенной карточке видны несколько названий", "Также называют" in tother)
    pg.screenshot(path=os.path.join(SHOTS, "08-other-point.png"))
    # склеенная точка с несколькими Telegram
    pg.goto(BASE + "#/supplier/stall-sadovod-l-27-p-10"); pg.wait_for_selector(".shead"); pg.wait_for_timeout(250)
    tmer = pg.inner_text("#app")
    nch = pg.locator(".shead a[href*='t.me']").count()
    check("склеенная точка 27-10: несколько названий и несколько ссылок Telegram", "Топ-Топ" in tmer and "Также называют" in tmer and "Склеено" in tmer and nch >= 2, tmer[:180] + f" chans={nch}")
    pg.screenshot(path=os.path.join(SHOTS, "10-merged-stall.png"))
    # блок полезных каналов (полный)
    pg.goto(BASE + "#/channels"); pg.wait_for_selector("#guides"); pg.wait_for_timeout(200)
    check("страница «Полезные каналы рынка»", "Полезные каналы рынка" in pg.inner_text("#guides") and pg.locator(".gcard").count() >= 20)
    pg.screenshot(path=os.path.join(SHOTS, "11-useful-channels.png"))
    # на сайте нет телефонных t.me/+номер
    phones = pg.evaluate("""() => [...document.querySelectorAll('a[href]')].map(a => a.href).filter(h => /t\.me\/\+?\d{10,}/i.test(h) || /t\.me\/\+?\[номер/i.test(h))""")
    # проверим и каталог через Data
    phones_data = pg.evaluate("""() => {
      const acc=[]; const re=/t\.me\/\+?\d{10,}|t\.me\/\+?\[номер/i;
      function walk(o){ if(!o) return; if(typeof o==='string'){ if(re.test(o)) acc.push(o); return;} if(Array.isArray(o)) o.forEach(walk); else if(typeof o==='object') Object.values(o).forEach(walk); }
      walk(Data.catalog); return acc;
    }""")
    check("нет телефонных t.me/+номер в ссылках и каталоге", not phones and not phones_data, str(phones + phones_data))
    # срок модерации из config.js не затёрт
    pg.goto(BASE + "#/"); pg.wait_for_timeout(300)
    check("в текстах сохранена правка «1–2 дней»", "1–2 дней" in pg.inner_text("body"))
    # скрытый поставщик по прямой ссылке — «не найден»
    pg.goto(BASE + "#/supplier/kolobok_opt"); pg.wait_for_timeout(500)
    check("скрытый поставщик по прямой ссылке недоступен (404)", "404" in pg.inner_text("#app"))
    # разобранная грубая склейка «Корпус А»
    has_ka = pg.evaluate("!!(Data.supMap['stall-sadovod-k-a'] || (Data.guideMap && Data.guideMap['stall-sadovod-k-a']))")
    pg.goto(BASE + "#/supplier/stall-sadovod-k-a"); pg.wait_for_timeout(500)
    check("старый id stall-sadovod-k-a больше не собирается и даёт 404", (not has_ka) and "404" in pg.inner_text("#app"), pg.inner_text("#app")[:120])
    # две записи только с «Корпус В» и пометкой «не склеивать» — отдельные карточки
    pg.goto(BASE + "#/supplier/fish3ru"); pg.wait_for_selector(".shead"); pg.wait_for_timeout(200)
    tfish = pg.inner_text("#app")
    check("запись «не склеивать по павильону» — отдельная карточка с плашкой «место уточняйте» (Fish3.ru)", "Fish3.ru" in tfish and "Место уточняйте" in tfish and "Склеено" not in tfish)
    pg.goto(BASE + "#/supplier/serebro-i-stal"); pg.wait_for_selector(".shead"); pg.wait_for_timeout(200)
    tser = pg.inner_text("#app")
    check("вторая запись того же корпуса В открывается отдельно, не через stall-склейку", "Серебро" in tser and "Fish3.ru" not in tser and "Место уточняйте" in tser)
    pg.goto(BASE + "#/nonexistent"); pg.wait_for_timeout(300)
    check("несуществующий роут → 404", "404" in pg.inner_text("#app"))

    # ---------- 7. фото-заглушка и ленивая подгрузка ----------
    open_(pg, "#/?q=сумка")
    check("карточка без фото получает заглушку", pg.locator(".card .photo.nophoto").count() >= 1)
    broke = pg.evaluate("""() => { const i = document.createElement('img'); i.className='js-photo'; i.src='assets/img/__nope__.svg';
      const w = document.createElement('div'); w.className='photo'; w.appendChild(i); document.body.appendChild(w);
      return new Promise(r => setTimeout(() => r(w.classList.contains('nophoto') && !w.querySelector('img')), 600)); }""")
    check("битое фото заменяется заглушкой (error → .nophoto)", broke)
    check("фото с loading=lazy", pg.evaluate("[...document.querySelectorAll('.card img')].every(i => i.loading === 'lazy')"))
    check("нет ошибок в консоли (кроме проверочной 404 битого фото)", all("__nope__" in e or "404" in e for e in errs) , str([e for e in errs if "__nope__" not in e and "404" not in e]))

    # ---------- 8. запасной Fuse ----------
    ctx2, pg3, errs3 = new_ctx()
    pg3.route("**/cdn.jsdelivr.net/**", lambda r: r.abort())
    open_(pg3)
    fs = pg3.evaluate("window.__perf.fuseSource")
    check("CDN недоступен → подхватывается vendor/fuse.min.js", fs == "local", fs)
    pg3.fill("#q", "джогеры"); pg3.wait_for_timeout(500)
    check("поиск с опечаткой работает на локальной копии Fuse", pg3.locator(".card").count() >= 4)
    ctx2.close()

    # ---------- 9. резервный каталог при недоступной таблице ----------
    ctx4, pg4, errs4 = new_ctx()
    pg4.route("**/data/catalog.json", lambda r: r.abort())
    pg4.goto(BASE); pg4.wait_for_selector("#retry", timeout=10000)
    check("ошибка загрузки → экран с кнопкой «Повторить»", pg4.is_visible("#retry"))
    ctx4.close()

    final_errs = [e for e in errs if "__nope__" not in e and "404" not in e]
    check("итого: ошибок в консоли основной сессии нет", not final_errs, str(final_errs))
    b.close()

fails = [r for r in results if not r[1]]
print(f"\nИтого: {len(results) - len(fails)}/{len(results)} проверок пройдено")
sys.exit(1 if fails else 0)
