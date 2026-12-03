#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Normalize and refine pavilion fields. Does not invent stalls. Does not change verified
unless a new source date is added (we never flip verified here)."""
from __future__ import annotations
import csv, json, re, sys
from pathlib import Path

BASE = Path("/workspace/supplier-aggregator/data")
CSV_PATH = BASE / "suppliers.csv"
FIELDS = ["supplier_name","market","pavilion","category","tg_channel","other_links","source","verified","notes"]

LAT2CYR = str.maketrans({
    "A":"А","B":"В","C":"С","E":"Е","H":"Н","K":"К","M":"М","O":"О","P":"Р","T":"Т","X":"Х",
    "a":"а","b":"в","c":"с","e":"е","h":"н","k":"к","m":"м","o":"о","p":"р","t":"т","x":"х",
})

def load_posts():
    idx = {}
    for fn in ("tg_vitrines.jsonl", "tg_vitrines_deep.jsonl"):
        p = BASE / "raw" / fn
        if not p.exists():
            continue
        for line in p.open(encoding="utf-8"):
            o = json.loads(line)
            if o.get("post_id"):
                idx[(o["channel"], int(o["post_id"]))] = o.get("text") or ""
    return idx

def post_text(src: str, posts: dict) -> str:
    m = re.match(r"https://t\.me/([A-Za-z0-9_]+)/(\d+)$", (src or "").strip())
    if not m:
        return ""
    return posts.get((m.group(1), int(m.group(2))), "")

def cyr_token(tok: str) -> str:
    return tok.translate(LAT2CYR)

def typo_compact(p: str) -> str:
    """Conservative typography: case, Latin→Cyrillic in letters next to digits, spaces.
    Do not split line codes like К11, СТ6, З9."""
    if not p:
        return p
    s = p.replace("—", "–").replace("−", "–")
    s = re.sub(r"[ \t]+", " ", s).strip()
    def up_letters(m):
        return "".join(ch.translate(LAT2CYR).upper() if ch.isalpha() else ch for ch in m.group(0))
    s = re.sub(
        r"[A-Za-zА-Яа-яЁё]+(?=\d)|(?<=\d)[A-Za-zА-Яа-яЁё]+|[A-Za-zА-Яа-яЁё](?=-)|(?<=-)[A-Za-zА-Яа-яЁё]\b",
        up_letters, s,
    )
    s = re.sub(r"([0-9А-ЯЁа-яёA-Za-z])\s*-\s*", r"\1-", s)
    s = re.sub(r"\b([А-ЯЁ])\s+(\d)", r"\1-\2", s)
    # "2К-38, 40" → "2К-38,40"; not "65, 1 этаж" and not "Е7-116, 23А-9"; not "Линии 16, 22"
    def _comma(m):
        # collapse only when left context looks like a stall list (hyphenated code)
        left = s[:m.start()]
        if re.search(r"[-–]\d+$", left) or re.search(r"[А-ЯЁ]\d+$", left):
            return "," + m.group(1)
        return m.group(0)
    s = re.sub(r",\s+(\d+)(?!\s*этаж)(?![А-ЯЁа-яёA-Za-z-])", _comma, s)
    s = re.sub(r"\s*;\s*", ", ", s)
    return s.strip()

def is_point_row(r: dict) -> bool:
    name = r.get("supplier_name") or ""
    if re.search(r"(официальный канал|официальный чат|агрегатор|чат точки|\bчат\b)", name, re.I):
        if "чат точки" in name.lower() and re.search(r"\d", r.get("pavilion") or ""):
            return True
        return False
    if re.search(r"поставщики|поиск товаров оптом|оптом: садовод", name, re.I) and not (r.get("pavilion") or "").strip():
        return False
    return True


def typo_sadovod(p: str) -> str:
    # "1-5-14 Корпус А" / "2 СЦ 1/2- Корпус А" before hyphen-space collapse
    raw = (p or "").strip()
    m = re.match(r"^(.+?)\s*[–\-]?\s*Корпус\s+([А-ЯЁа-яёA-Za-z\d][^,]*)$", raw)
    if m and "·" not in raw and re.search(r"\d", m.group(1)):
        stall = typo_compact(m.group(1).strip().strip("-–—, "))
        corp = typo_compact(m.group(2).strip())
        if re.match(r"^[A-Za-zА-Яа-яЁё]$", corp):
            corp = cyr_token(corp.upper())
        return f"Корпус {corp} · пав. {stall}"
    s = typo_compact(p)
    m = re.match(r"(?i)^(\d+)\s+линия\s+(\d+)\s+контейнер$", s)
    if m:
        return f"Линия {m.group(1)} · контейнер {m.group(2)}"
    m = re.match(r"(?i)^(\d+)\s+линия\s+(\d+)\s*павильоны?$", s)
    if m:
        return f"Линия {m.group(1)} · пав. {m.group(2)}"
    m = re.match(r"(?i)^(\d+)\s+линия\s+(\d+)$", s)
    if m:
        return f"Линия {m.group(1)} · пав. {m.group(2)}"
    m = re.match(r"(?i)^линия\s+(\d+[А-Яа-яёA-Za-z]?)\s*[,:]?\s*пав(?:ильон)?ы?\s*[:.]?\s*(.+)$", s)
    if m:
        return f"Линия {cyr_token(m.group(1))} · пав. {typo_compact(m.group(2).strip())}"
    m = re.match(r"(?i)^корпус\s+([А-ЯA-Za-яё\d]+)\s*,\s*(?:этаж\s+(\d+)\s*,\s*)?(.+)$", s)
    if m and "павильон не" not in s.lower() and "·" not in s:
        corp = cyr_token(m.group(1).upper()) if m.group(1).isalpha() or len(m.group(1))==1 else m.group(1)
        rest = typo_compact(m.group(3).strip())
        floor = m.group(2)
        m2 = re.match(r"^([А-ЯЁ])-(\d.*)$", rest)
        if floor and m2:
            rest = f"{floor}{m2.group(1)}-{m2.group(2)}"
        if not rest.lower().startswith("пав"):
            return f"Корпус {corp} · пав. {rest}"
        return f"Корпус {corp} · {rest}"
    m = re.match(r"(?i)^(корпус\s+\S+)\s*·\s*пав\.?\s*(.+)$", s)
    if m:
        head = m.group(1)
        head = head[0].upper() + head[1:].replace("корпус", "Корпус")
        return f"{head} · пав. {typo_compact(m.group(2))}"
    s = re.sub(r"(пав\.\s*)(\d[А-ЯЁ])\s+(\d)", r"\1\2-\3", s)
    return s


def typo_tyak(p: str) -> str:
    s = typo_compact(p)
    m = re.match(r"(?i)^(\d+)\s*линия\s+ряд\s+(\d+)\s*([А-ЯЁа-яё])\s+контейнер\s+(\d+)", s)
    if m:
        return f"Линия {m.group(1)} · ряд {m.group(2)}{m.group(3).upper()}, контейнер {m.group(4)}"
    m = re.match(r"(?i)^(\d+)\s*линия\s*-?\s*(\d.*)$", s)
    if m:
        return f"Линия {m.group(1)} · место {typo_compact(m.group(2))}"
    m = re.match(r"^([А-ЯЁ])-(\d.*)$", s)
    if m and "·" not in p:
        return s
    m = re.match(r"(?i)^сектор\s+(.+)$", s)
    if m:
        return typo_compact(m.group(1))
    m = re.match(r"(?i)^склад\s+(.+)$", s)
    if m:
        return "Склад " + typo_compact(m.group(1))
    m = re.match(r"(?i)^линия\s+(\S+)\s+павильоны?\s+(.+)$", s)
    if m:
        return f"Линия {cyr_token(m.group(1))} · пав. {typo_compact(m.group(2))}"
    return s


def typo_yv(p: str) -> str:
    s = typo_compact(p)
    # only the known reversed form 22Ф-… → Ф22-…; do not flip 26А-91
    m = re.match(r"^(\d{1,2})(Ф)-(\d.*)$", s)
    if m:
        s = typo_compact(f"{m.group(2)}{m.group(1)}-{m.group(3)}")
    m = re.match(r"(?i)^ряд\s+(\d+)\s*павильоны?\s*(.+)$", s)
    if m:
        return f"Линия {m.group(1)} · пав. {typo_compact(m.group(2))}"
    m = re.match(r"(?i)^линия\s+(\d+[А-ЯЁ]?)\s*[–\-,:]?\s*павильоны?\s*(.+)$", s)
    if m:
        return f"Линия {m.group(1)} · пав. {typo_compact(m.group(2))}"
    m = re.match(r"(?i)^([А-ЯЁ]?\d+[А-ЯЁ]?)\s*(?:линия|ряд),\s*павильоны?\s+(.+?)(?:,\s*\d\s*этаж)?$", s)
    if m:
        rest = typo_compact(m.group(2).replace(" и ", ", "))
        return f"Линия {cyr_token(m.group(1))} · пав. {rest}"
    m = re.match(r"(?i)^линия\s+(\S+)\s+павильоны?\s+(.+)$", s)
    if m:
        return f"Линия {cyr_token(m.group(1))} · пав. {typo_compact(m.group(2))}"
    return s

def typo_by_market(market: str, p: str) -> str:
    if not (p or "").strip():
        return p
    if market.startswith("ТЯК"):
        return typo_tyak(p)
    if market.startswith("Южные"):
        return typo_yv(p)
    if "Садовод" in (market or ""):
        return typo_sadovod(p)
    return typo_compact(p)


# Explicit enrichments from source cards/posts (only when clearly stated).
# key = 0-based index. value = (new_pavilion, note, also_market_or_None)
ENRICH = {
    630: ("Корпус Б · пав. 2В-77",
          "Павильон уточнён по названию («Б 2-В-77») и по описанию карточки https://sadovodbazar.ru/supplier/blesksadovod/: «КОРПУС Б, 2 этаж, ряд В, место 77».", None),
    340: ("Корпус Б · пав. 2Г-100",
          "Павильон уточнён по названию («КОРПУС Б 2 ЭТАЖ РЯД Г100») и по описанию карточки https://sadovodbazar.ru/supplier/electronicssadovod/: «ТК САДОВОД РЯД В МЕСТО КБ2Г100».", None),
    402: ("Корпус Б · пав. 2В-104у",
          "Павильон уточнён по описанию карточки https://sadovodbazar.ru/supplier/noski2137/: «Наш адрес ТЦ Садовод Корпус Б 2В-104у». В каталоге стояло только «Корпус В» — неверно склеенный код.", None),
    398: ("Корпус М · место 18, магазин 95",
          "Павильон уточнён по названию и по описанию карточки https://sadovodbazar.ru/supplier/club222865817/: «место 18 магазин 95». Корпус М — как в поле адреса каталога.", None),
    529: ("Корпус Б · пав. 2А-31",
          "Павильон уточнён по описанию карточки https://sadovodbazar.ru/supplier/jeansfe/: «корпус Б, 2-й этаж, линия А, Павильон №31».", None),
    537: ("Корпус Б · пав. 2Д-73",
          "Павильон уточнён по описанию карточки https://sadovodbazar.ru/supplier/id420758600/: «наш место 2-д73 кб».", None),
    518: ("Корпус Б · пав. 1В-73",
          "Павильон уточнён по описанию карточки https://sadovodbazar.ru/supplier/samandarsadovod/: «Т.Ц. Садовод Корпус Б. 1.В.73».", None),
    576: ("Линия 18 · пав. 17",
          "Павильон уточнён по описанию карточки https://sadovodbazar.ru/supplier/omar2295/: «РЫНОК САДОВОД 18-я ЛИНИЯ, БУТИК 17». «Корпус В» в каталоге не подтверждается этим текстом.", None),
    652: ("Линия 24 · пав. 107",
          "Павильон уточнён по описанию карточки https://sadovodbazar.ru/supplier/sodiqjon5300/: «24_ЛИНИЯ_107 МЕСТО». «Корпус Г» в каталоге не подтверждается этим текстом.", None),
    333: ("Птичий рынок · ряд А, пав. 36",
          "Павильон уточнён по описанию карточки https://sadovodbazar.ru/supplier/sadovodsladost/: «УТК САДОВОД ПТИЧИЙ РЫНОК РЯД А. ПАВИЛЬОН 36».", None),
    319: ("Птичий рынок · 5-вход, ряд А, место А-53",
          "Павильон уточнён по карточкам товаров на https://sadovodbazar.ru/supplier/produkt2803/: повтор «ПТИЧИЙ РЫНОК 5-ВХОД РЯД-А МЕСТО А-53». В тексте также встречается «ЭП-11» — не объединял.", None),
    102: ("Корпус 1 (Дракон Сити) · линия Г, пав. 06-08",
          "Павильон уточнён по названию («1 Корпус 1Г 06») и по описанию карточки https://sadovodbazar.ru/supplier/dmitriyakhmedov/: «Дракон сити 1 Корпус линия Г павильон 06-08». В каталоге стояло «Корпус 1G» (латиница G = Г).", None),
    222: ("Линия 32 · пав. 106",
          "Павильон уточнён по названию («32 линия –106») и по описанию карточки https://sadovodbazar.ru/supplier/ninafyodrov/: «Место 32-106».", None),
    332: ("Линия 9 · пав. 86",
          "Павильон уточнён по описанию карточки https://sadovodbazar.ru/supplier/udobreniyadlyasadaioqorod/: «Торговый Центр Садовод линия 9 повельен 86».", None),
    478: ("Корпус 1 (Дракон Сити) · 2 этаж, ряд А, место 10",
          "Павильон уточнён по описанию карточки https://sadovodbazar.ru/supplier/club221092893/: «корпус 1, 2 й этаж. РЯД А. Место 10».", None),
    485: ("Линия 25 · пав. 49",
          "Павильон уточнён по описанию карточки https://sadovodbazar.ru/supplier/id392129217/: «линия 25-павильон-49». В каталоге стояло «пав. -49» — сбой разбора дефиса.", None),
    495: ("Корпус Б · линия 2, контейнер 16А",
          "Павильон уточнён по описанию карточки https://sadovodbazar.ru/supplier/id706953335/: «Корпус Б, Линия 2, Контейнер 16А».", None),
    530: ("Линия 18 · магазин 95",
          "Павильон уточнён по описанию карточки https://sadovodbazar.ru/supplier/id513882922/: «линия 18 магазин 95».", None),
    617: ("Корпус А · пав. 2В-84",
          "Павильон уточнён по описанию карточки https://sadovodbazar.ru/supplier/ktoan1997/: «Корпус А Этаж 2 Линия В Место 84». В каталоге стояло «Корпус А · Линия 2» — этаж 2 был принят за номер линии.", None),
    1057: ("Линия 24 / Корпус А, 1 этаж · павильоны не указаны",
           "павильон не уточнён: в посте https://t.me/sadovodtk/27330 два места без номера точки — «Одежда для новорожденных – 24 линия» и «одежда для беременных Корпус А, 1 этаж». Не склеивать по павильону.", None),
    1445: ("Линии 7, 25 · павильоны не указаны",
           "павильон не уточнён: в официальном посте https://t.me/yugnie_vorota/533 указаны только «Линии 7, 25», без номера места. Не склеивать по павильону.", None),
    1339: ("Линии 16, 22 · павильоны не указаны",
           "павильон не уточнён: в официальном посте https://t.me/yugnie_vorota/563 указаны только «Линии 16, 22», без номера места. Не склеивать по павильону.", None),
    1382: ("Линии 3, 19 · павильоны не указаны",
           "павильон не уточнён: в официальном посте https://t.me/yugnie_vorota/555 указаны только «Линии 3, 19», без номера места. Не склеивать по павильону.", None),
    1174: ("вход 12 (самовывоз) · павильон не указан",
           "павильон не уточнён: в посте https://t.me/yuzhnie_vorota_moskva_rynok/22068 место указано как «Самовывоз юж ворота, вход 12», номера павильона нет.", None),
    1175: ("вход 12 (самовывоз) · павильон не указан",
           "павильон не уточнён: в посте https://t.me/lublino_moskva_rynok/25053 место указано как «Самовывоз Москва юж ворота, вход 12», номера павильона нет. Рынок исправлен на Южные ворота по этому посту (было ТЯК Москва, потому что объявление стояло в витрине ТЯК).",
           "Южные ворота"),
    114: ("Корпус М · павильон не указан",
          "павильон не уточнён: на карточке https://sadovodbazar.ru/supplier/club222194265/ и в описании есть только «ТК Садовод» / «Корпус М», номера места нет. Не склеивать по павильону.", None),
    188: ("Птичий рынок · павильон не указан",
          "павильон не уточнён: на карточке https://sadovodbazar.ru/supplier/club225897049/ только «Мы находимся на рынке Садовод!», номера места нет. Не склеивать по павильону.", None),
    447: ("Корпус ТЦ · павильон не указан",
          "павильон не уточнён: на карточке https://sadovodbazar.ru/supplier/club202168934/ адреса с номером места нет (в названии «корпус тц маскв»). Не склеивать по павильону.", None),
    654: ("Военторг · павильон не указан",
          "павильон не уточнён: на карточке https://sadovodbazar.ru/supplier/oybek-36-38/ номера места нет. Не склеивать по павильону.", None),
    677: ("Корпус В · павильон не указан",
          "павильон не уточнён: на карточке https://sadovodbazar.ru/supplier/serebro-i-stal/ павильона Садовода нет (указан самовывоз / интернет-магазин). Не склеивать по павильону.", None),
    684: ("Корпус В · павильон не указан",
          "павильон не уточнён: на карточке https://sadovodbazar.ru/supplier/fish3ru/ указан магазин «Японские снасти FISH3.RU», Горького 7а, ТЦ «ГОРОД»; павильона на Садоводе нет. Не склеивать по павильону.", None),
    44:  ("Корпус Б, 2 вход · павильон не указан",
          "павильон не уточнён: в описании канала только «Корпус Б, 2 вход», точное место не детализировано. Не склеивать по павильону.", None),
    57:  ("павильон не указан",
          "павильон не уточнён: в описании канала только «места: ТЯК Москва Люблино», номера секции нет.", None),
    1202: ("павильон не указан",
           "павильон не уточнён: в официальном посте https://t.me/yugnie_vorota/622 текст «45 конструкторов за 298 000 ₽ — !» — это не адрес точки.", None),
    1207: ("павильон не указан",
           "павильон не уточнён: в официальном посте https://t.me/yugnie_vorota/619 текст «20 стволов за 28 300 ₽ — !» — это не адрес точки.", None),
    1285: ("павильон не указан",
           "павильон не уточнён: в официальном посте https://t.me/optmoskvaru/3265 текст про экскурсию, номера павильона нет.", None),
    867: ("павильон не указан",
          "павильон не уточнён: в официальном посте https://t.me/optmoskvaru/3584 речь о сертификате на аренду фотостудии, номера павильона нет.", None),
    1196: ("павильон не указан",
           "павильон не уточнён: в официальном посте https://t.me/yugnie_vorota/624 текст «50 000 ₽ 500 000 ₽ за 5 оборотов!» — это не адрес точки.", None),
    982: ("А-120",
          "Из поля павильона убран рекламный хвост («бензопила от 6 000 ₽»); место «А-120» взято из того же официального поста https://t.me/optmoskvaru/3480.", None),
    744: ("Линии 32, 33 · павильоны не указаны",
          "павильон не уточнён: в официальном посте https://t.me/sadovodtk/29770 указаны только «Линии 32, 33», без номера места. Не склеивать по павильону.", None),
    803: ("Линии 24, 25 · павильоны не указаны",
          "павильон не уточнён: в официальном посте https://t.me/sadovodtk/29531 указаны только «Линии 24,25», без номера места. Не склеивать по павильону.", None),
    810: ("Линии 13, 30 · павильоны не указаны",
          "павильон не уточнён: в официальном посте https://t.me/sadovodtk/29491 указаны только «Линии 13, 30», без номера места. Не склеивать по павильону.", None),
    828: ("Линии 31, 32, 33 · павильоны не указаны",
          "павильон не уточнён: в официальном посте https://t.me/sadovodtk/29428 указаны только «Линии 31, 32, 33», без номера места. Не склеивать по павильону.", None),
    858: ("Линия 14 («Модная Линия») · павильоны не указаны",
          "павильон не уточнён: в официальном посте https://t.me/sadovodtk/29071 указана «Линия 14, «Модная Линия»» без номера места. Не склеивать по павильону.", None),
    901: ("Линии 12, 15, 16 · павильоны не указаны",
          "павильон не уточнён: в официальном посте https://t.me/yugnie_vorota/899 указаны только линии 12, 15, 16, без номера места. Не склеивать по павильону.", None),
    912: ("Линии 3, 5, 6, 9 · павильоны не указаны",
          "павильон не уточнён: в официальном посте https://t.me/yugnie_vorota/891 указаны только линии 3, 5, 6 и 9, без номера места. Не склеивать по павильону.", None),
    930: ("Линии 19, 22 · павильоны не указаны",
          "павильон не уточнён: в официальном посте https://t.me/yugnie_vorota/878 указаны только «Линия 19 и 22», без номера места. Не склеивать по павильону.", None),
    936: ("Линии 8, 22 · павильоны не указаны",
          "павильон не уточнён: в официальном посте https://t.me/yugnie_vorota/868 указаны только «Линия 8 и 22», без номера места. Не склеивать по павильону.", None),
    963: ("Линия 16 · павильоны не указаны",
          "павильон не уточнён: в официальном посте https://t.me/yugnie_vorota/845 указана только линия 16, без номера места. Не склеивать по павильону.", None),
    998: ("Линии 15, 20, 21 · павильоны не указаны",
          "павильон не уточнён: в официальном посте https://t.me/yugnie_vorota/803 указаны только линии 15, 20, 21, без номера места. Не склеивать по павильону.", None),
    1001: ("Линия 7 · павильоны не указаны",
           "павильон не уточнён: в официальном посте https://t.me/yugnie_vorota/801 указана только линия 7, без номера места. Не склеивать по павильону.", None),
    1049: ("Линии 23, 26 · павильоны не указаны",
           "павильон не уточнён: в официальном посте https://t.me/yugnie_vorota/738 указаны только линии 23 и 26, без номера места. Не склеивать по павильону.", None),
    1083: ("Линия Н15 · павильоны не указаны",
           "павильон не уточнён: в официальном посте https://t.me/yugnie_vorota/700 указана только линия Н15, без номера места. Не склеивать по павильону.", None),
    943: ("Корпус 1 (Дракон Сити), 2 этаж · павильоны не указаны",
          "павильон не уточнён: в официальном посте https://t.me/sadovodtk/28384 указан только новый корпус 1 «Дракон Сити», этаж 2, без номера места. Не склеивать по павильону.", None),
    959: ("Корпус 1 (Дракон Сити) · павильоны не указаны",
          "павильон не уточнён: в официальном посте https://t.me/sadovodtk/28264 указан только новый корпус 1 (Дракон Сити), без номера места. Не склеивать по павильону.", None),
    968: ("Корпус 1 (Дракон Сити), 2 этаж · павильоны не указаны",
          "павильон не уточнён: в официальном посте https://t.me/sadovodtk/28172 указан только корпус 1 «Дракон Сити», 2-й этаж, без номера места. Не склеивать по павильону.", None),
    981: ("Корпус 1 (Дракон Сити), 2 этаж · павильоны не указаны",
          "павильон не уточнён: в официальном посте https://t.me/sadovodtk/28023 анонс фестиваля в новом корпусе «Дракон Сити», 2 этаж, без номера места. Не склеивать по павильону.", None),
    1021: ("Корпус 1, 1 этаж, линия В и линия 13 · павильоны не указаны",
           "павильон не уточнён: в официальном посте https://t.me/sadovodtk/27650 указаны зона корпуса и линии, без номера места. Не склеивать по павильону.", None),
    1058: ("Линии 13, 28, 30 / Корпус 1, 1 этаж · павильоны не указаны",
           "павильон не уточнён: в официальном посте https://t.me/sadovodtk/27311 указаны только линии 13, 28, 30 и корпус 1, этаж 1, без номера места. Не склеивать по павильону.", None),
    700: ("Линия 30 · контейнер 32",
          "Павильон приведён к единому написанию по самому полю и названию: «30 линия 32 контейнер».", None),
    742: ("Линия 12 · пав. 132",
          "Павильон приведён к единому написанию по самому полю и названию: «12 линия 132».", None),
    878: ("Корпус 1 (Дракон Сити) · 2 этаж, линия А, пав. 09",
          "Павильон уточнён по самому полю и названию: «Драгон Сити Корпус 1 2 этаж Линия А 09 павильон».", None),
    1000: ("Корпус Технолайн · пав. Б76/82",
           "Павильон приведён к единому написанию по официальному посту https://t.me/optmoskvaru/3463: «Корпус Технолайн, Б76/82».", None),
    1132: ("Линия 24 · пав. 122",
           "Павильон приведён к единому написанию по самому полю и названию: «24 линия 122 павильон».", None),
}



def has_stall_token(p: str) -> bool:
    if re.search(r"(?:пав(?:ильон)?ы?|магазин(?:ы)?|бутик(?:и)?|мест[ао]|контейнер)\s*[№.:-]*\s*\d", p, re.I):
        return True
    if re.search(r"\d+\s*(?:пав(?:ильон)?ы?|магазин(?:ы)?|бутик(?:и)?|контейнер)\b", p, re.I):
        return True
    if re.search(r"\d+[А-Яа-яёA-Za-z]?-\d|[А-Яа-яёA-Za-z]\d*-\d", p):
        return True
    if re.search(r"пав\.\s*[A-Za-zА-Яа-яё]?\d", p, re.I):
        return True
    if re.search(r"[А-ЯЁа-яёA-Za-z]\d+\s*/\s*\d+", p):
        return True
    if re.search(r"\d+\s*[./]\s*\d+", p):
        return True
    # "12 линия 132", "2 линия - 93"; not "Линии 32, 33"
    if re.search(r"лини[яи]\s+[\dА-Яа-яёA-Za-z]+(?:\s*[,и/]\s*[\dА-Яа-яёA-Za-z]+)+\s*$", p, re.I):
        return False
    if re.search(r"(?:\d+\s*лини[яи]\s*[–\-]?\s*\d+|лини[яи]\s*\d+\s+[–\-]?\s*\d+)", p, re.I):
        return True
    return False

def is_only_zone(p: str) -> bool:
    """Pavilion is only a building/line, a slogan, or otherwise not a stall — merge risk."""
    p = (p or "").strip()
    if not p:
        return False
    if re.search(
        r"₽|стволов|конструкторов|экскурси|сертификат|оборотов|самовывоз|"
        r"не указан|не детализ|номер павильона|найти магазин|данные товары|"
        r"товары представлен|товары расположен|ищите на",
        p, re.I,
    ):
        return True
    base = re.sub(r"\s*[·•]\s*павильоны не указаны$", "", p, flags=re.I).strip()
    if re.match(
        r"^(?:корпус\s+\S+|птичий рынок|военторг|"
        r"линии?\s+[\dА-Яа-яёA-Za-z«»“”\"]+(?:\s*[,и/]\s*[\dА-Яа-яёA-Za-z]+)*|"
        r"ряд\s+[\dА-Яа-яё]+)$",
        base, re.I,
    ):
        return True
    if re.search(r"корпус|лини[яи]|птичий|военторг", p, re.I) and not has_stall_token(p):
        # landmark shop names kept as-is (Велдиш и т.п.) — not only-zone for auto-rewrite,
        # but still a zone if it is just корпус+линия.
        if re.search(r"магазин\s+«|напротив", p, re.I):
            return False
        return True
    return False


def main():
    dry = "--apply" not in sys.argv
    posts = load_posts()  # loaded for possible future post checks; enrich already researched
    _ = posts
    rows = list(csv.DictReader(CSV_PATH.open(encoding="utf-8")))
    stats = {
        "reviewed_net": 0,
        "normalized": 0,
        "refined": 0,
        "not_refined": 0,
        "not_a_point": 0,
        "only_corpus_found": 0,
        "only_corpus_fixed": 0,
        "only_corpus_refined": 0,
        "only_corpus_not_refined": 0,
        "market_fixed": 0,
        "by_market": {},
        "verified_unchanged": True,
    }
    def bump(mk, key):
        d = stats["by_market"].setdefault(mk, {"reviewed":0,"normalized":0,"refined":0,"not_refined":0,"not_a_point":0})
        d[key] = d.get(key, 0) + 1

    diffs = []
    for i, r in enumerate(rows):
        old_p = (r.get("pavilion") or "")
        old_m = r.get("market") or ""
        old_v = r.get("verified") or ""
        net = old_v == "нет"
        only_corp = (i in ENRICH) or is_only_zone(old_p)
        if not net and not only_corp:
            continue

        new_p = old_p
        new_m = old_m
        note = ""
        kind = None

        if i in ENRICH:
            new_p, note, mk2 = ENRICH[i]
            if mk2:
                new_m = mk2
            kind = "refine" if "павильон не уточнён" not in note else "not_refined"
        elif net and not is_point_row(r) and not (old_p or "").strip():
            kind = "not_a_point"
            new_p = old_p
        elif only_corp and is_only_zone(old_p) and not has_stall_token(old_p):
            # generic: keep zone, mark not found
            zone = typo_by_market(old_m, old_p).strip()
            zone = re.sub(r"\s*[·•]\s*павильоны не указаны$", "", zone, flags=re.I).strip()
            if re.search(r"₽|стволов|конструкторов|экскурси|сертификат|оборотов", zone, re.I):
                new_p = "павильон не указан"
            else:
                new_p = f"{zone} · павильоны не указаны" if zone and "павильон не указан" not in zone.lower() else (zone or "павильон не указан")
            note = "павильон не уточнён: в исходной записи указаны только корпус/линия (или зона) без номера места. Не склеивать по павильону."
            kind = "not_refined"
        elif net:
            cand = typo_by_market(old_m, old_p)
            if cand != old_p:
                new_p = cand
                note = "Павильон приведён к единому написанию (буквы, пробелы, тире), смысл адреса не менялся."
                kind = "typo"
            else:
                kind = "same"
        else:
            kind = "same"

        if r.get("verified") != old_v:
            stats["verified_unchanged"] = False

        if new_p == old_p and new_m == old_m and kind not in ("not_refined", "not_a_point", "refine"):
            if net:
                stats["reviewed_net"] += 1
                bump(old_m, "reviewed")
            continue

        r["pavilion"] = new_p
        r["market"] = new_m
        if note:
            n = (r.get("notes") or "").strip()
            if note not in n:
                r["notes"] = (n + " " + note).strip() if n else note

        diffs.append((i, r["supplier_name"][:50], old_m, new_m, old_p, new_p, kind, r["verified"]))

        if net:
            stats["reviewed_net"] += 1
            bump(new_m, "reviewed")
            if kind == "typo":
                stats["normalized"] += 1
                bump(new_m, "normalized")
            elif kind == "refine":
                stats["refined"] += 1
                bump(new_m, "refined")
            elif kind == "not_refined":
                stats["not_refined"] += 1
                bump(new_m, "not_refined")
            elif kind == "not_a_point":
                stats["not_a_point"] += 1
                bump(new_m, "not_a_point")
        if only_corp:
            stats["only_corpus_found"] += 1
            if new_p != old_p:
                stats["only_corpus_fixed"] += 1
                if kind == "refine":
                    stats["only_corpus_refined"] += 1
                elif kind == "not_refined":
                    stats["only_corpus_not_refined"] += 1
        if new_m != old_m:
            stats["market_fixed"] += 1

    # reviewed_net should include нет rows that were unchanged (already counted in the continue path)
    # but only_corp-only (verified=да) must not inflate reviewed_net — already handled.

    print("STATS", json.dumps(stats, ensure_ascii=False, indent=2))
    print(f"DIFFS {len(diffs)} (dry={dry})")
    for d in diffs:
        i, name, om, nm, op, np, kind, ver = d
        mark = "" if om == nm else f" MARKET {om}→{nm}"
        print(f"{i}\t{ver}\t{kind}\t{op!r} → {np!r}{mark}\t{name}")

    if not dry:
        tmp = CSV_PATH.with_suffix(".csv.tmp")
        with tmp.open("w", encoding="utf-8", newline="") as f:
            w = csv.DictWriter(f, fieldnames=FIELDS)
            w.writeheader()
            for r in rows:
                w.writerow({k: r.get(k, "") for k in FIELDS})
        tmp.replace(CSV_PATH)
        print("WROTE", CSV_PATH, "rows", len(rows))

if __name__ == "__main__":
    main()
