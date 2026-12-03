#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Merge vitrine posts (tg_vitrines.jsonl + tg_vitrines_deep.jsonl) into suppliers.csv.
Re-parses post text: market/pavilion from the 'Место/📍/📌/🏪' line, category from 'Продаёт', own TG/VK/wa.me links.
No raw phones: only explicit wa.me links are copied. Dedup by own TG username and by (market, canonical pavilion).
Post-only rows (no own public TG) are verified by the vitrine post date (alive if >= 2026-06-03)."""
from __future__ import annotations
import csv, json, re, sys
from datetime import datetime, timezone, timedelta
from pathlib import Path
from collections import Counter

BASE = Path("/workspace/supplier-aggregator/data")
import os
CSV_PATH = Path(os.environ.get("CSV_FILE", str(BASE / "suppliers.csv")))
FIELDS = ["supplier_name","market","pavilion","category","tg_channel","other_links","source","verified","notes"]
MSK = timezone(timedelta(hours=3))
ALIVE_AFTER = datetime(2026, 6, 3, tzinfo=timezone.utc)
MAX_NEW = int(sys.argv[1]) if len(sys.argv) > 1 else 10**9
MIN_DATE = datetime.fromisoformat(os.environ.get("MIN_DATE", "2025-06-01")).replace(tzinfo=timezone.utc)

SKIP_TG = {
    "moskvasadovod","sadovodp","sadovod","sadovodtk","sadovodch","sadovod_baza_ru","lublino_moskva_rynok","lublinomoskva",
    "lublino_tyak_moskva_rynok","lublino_tyak_moskva_rynok1","yuzhnie_vorota_moskva_rynok","yuzhnye_vorota_moskva_rynok",
    "yugnie_vorota","yugnie_vorota_chat","optmoskvaru","optmoskva_chat","wholesalemsk","share","iv","joinchat","sadovodbaza",
    "annasadovo","joker36ru","yvorota","sadovodsb","addstickers","proxy","socks","s","c","whatsapp",
}
CHANNEL_DEFAULT = {
    "moskvasadovod":"Садовод","sadovodp":"Садовод","sadovodtk":"Садовод","lublino_moskva_rynok":"ТЯК Москва",
    "lublinomoskva":None,"yuzhnie_vorota_moskva_rynok":"Южные ворота","optmoskvaru":"ТЯК Москва","yugnie_vorota":"Южные ворота",
}
EDITORIAL = {"optmoskvaru","yugnie_vorota"}

EMOJI = re.compile("[\U0001F000-\U0001FAFF\u2600-\u27BF\u2B00-\u2BFF\uFE0F\u200d\u2300-\u23FF\u2190-\u21FF\u25A0-\u25FF]+")
MARKET_KW = [
    ("Южные ворота", re.compile(r"южн\w*\s*ворот|тк\s*южные|\bюв\b", re.I)),
    ("ТЯК Москва",   re.compile(r"тяк|люблино", re.I)),
    ("Садовод",      re.compile(r"садов[оа]д|садавод", re.I)),
]
STALL = re.compile(
    r"(?:\d{1,2}\s?[-–/]\s?\d{1,3}|\d{0,2}[А-ЯЁA-Za-zа-яё]{1,3}\s?[-–]?\s?\d{1,3}(?:[-–/,]\s?\d{1,3})*|"
    r"пав(?:ильон)?\.?\s*\d+|место\s*\d+)", re.I)
BUCKETS = [
    ("Электротранспорт", r"электросамокат|электровелосипед|гироскутер|электротранспорт|моноколес"),
    ("Электроника", r"электроник|наушник|зарядк|смартфон|телефон|гаджет|умные часы|кабел[иь]\s*usb|камер[аы]"),
    ("Инструменты и стройтовары", r"инструмент|электропил|болгарк|шуруповерт|сантехник|стройматериал|крепёж|крепеж|сварк|стройтовар|отделочн|краск|смесител"),
    ("Автотовары", r"автозапчаст|автоаксессуар|автотовар|автомасл|автохим|шины|коврики в авто|автомобил"),
    ("Игрушки", r"игрушк|конструктор|кукл|настольн\w+ игр"),
    ("Обувь", r"\bобув|кроссовк|ботинк|туфл|сапог|угги|кеды|сандал|тапочк"),
    ("Сумки и аксессуары", r"\bсумк|рюкзак|кошел[её]к|чемодан|ремн[иь]|перчатк|варежк|галстук|платк|шарф|зонт"),
    ("Головные уборы", r"шапк|кепк|бейсболк|панам|головн\w+ убор"),
    ("Нижнее бельё, носки", r"нижнее бель|носк|колготк|трус[ыи]|лосин|термобель|пижам"),
    ("Детская одежда", r"детск\w+ (?:одежд|трикотаж|бель|плать)|одежд\w+ для (?:детей|новорожд|девочек|мальчиков)|подростков|новорожд"),
    ("Женская одежда", r"женск\w+ (?:одежд|плать|блуз|курт|пальто|костюм|джинс|трикотаж|футболк|свитер|кофт)|платья|блузк|туник|халат"),
    ("Мужская одежда", r"мужск\w+ (?:одежд|курт|костюм|рубаш|джинс|брюк|футболк|свитер|трикотаж)|мужск\w+ одежд"),
    ("Верхняя одежда, меха", r"верхн\w+ одежд|куртк|пуховик|пальто|шуб[аы]|мех[аовые]|дублёнк|дубленк|жилет"),
    ("Одежда (общее)", r"одежд|футболк|толстовк|худи|джинс|брюк|штаны|спортивн\w+ костюм|свитер"),
    ("Текстиль для дома", r"постельн|текстил|одеял|подушк|полотенц|плед|штор|матрас|ковр"),
    ("Хозтовары и товары для дома", r"хозтовар|1000 мелоч|1001 мелоч|товары для дома|посуд|кухонн|уборк|органайзер|швабр|банн|быт\w+ товар|пластик"),
    ("Косметика и парфюмерия", r"парфюм|духи|космет|аромат|крем|лак для ногтей|шампун|гигиен"),
    ("Бижутерия, часы, очки", r"бижутер|украшен|часы|очки|браслет|серьги|цепочк"),
    ("Канцтовары и упаковка", r"канцеляр|канцтовар|упаковк|пакет[ыов]|тетрад|рюкзаки школьн"),
    ("Праздник и декор", r"праздни|новогодн|ёлк|елк|гирлянд|воздушн\w+ шар|декор|сувенир|цвет[ыов]|свеч|искусственн\w+ цвет"),
    ("Товары для животных", r"для животных|зоотовар|корм для|лежанк"),
    ("Спорт и отдых", r"спорт\w+ товар|рыбалк|охот|туризм|палатк|велосипед"),
    ("Мебель и освещение", r"мебел|светильник|освещени|люстр"),
]
BUCKETS = [(n, re.compile(rx, re.I)) for n, rx in BUCKETS]

def bucket_of(text: str) -> str:
    for n, rx in BUCKETS:
        if rx.search(text or ""):
            return n
    return ""

LAT2CYR = str.maketrans({"a":"а","c":"с","e":"е","o":"о","p":"р","x":"х","k":"к","m":"м","t":"т","b":"в","h":"н","y":"у"})
def canon(pav: str) -> str:
    s = (pav or "").lower().replace("ё","е").translate(LAT2CYR)
    s = re.sub(r"(?:корпус|корп\.?|к/б)\s*[а-яa-z]?(?![а-я])", " ", s)
    s = re.sub(r"этаж\s*\d*|\d\s*этаж|вход\s*\w?|ряд|линия|лин\.?|павильоны?|пав\.?|место|секция|ст\b|тк\b", " ", s)
    s = re.sub(r"[^0-9а-я]", "", s)
    return s

def markets_of(m: str) -> list[str]:
    return [x.strip() for x in (m or "").split("/") if x.strip()]

def clean_line(s: str) -> str:
    s = EMOJI.sub(" ", s)
    return re.sub(r"\s+", " ", s).strip(" .,:;·|-–—")

def parse_place(text: str, channel: str):
    """-> (market, pavilion) or (None, None)."""
    default = CHANNEL_DEFAULT.get(channel)
    for raw in text.splitlines():
        if not re.search(r"📍|📌|🏪|место|адрес|садовод:|тяк|южные", raw, re.I):
            continue
        if re.match(r"\s*(?:фото|реклама|erid)", clean_line(raw), re.I):
            continue
        line = clean_line(raw)
        if len(line) > 110 or re.search(r"https?://|t\.me/|@\w", line):
            continue
        mk = None
        for name, rx in MARKET_KW:
            if rx.search(line):
                mk = name; break
        rest = line
        rest = re.sub(r"(?i)^(?:место|адрес)\s*:?\s*", "", rest)
        rest = re.sub(r"(?i)(?:тк\s*)?(?:южн\w*\s*ворот\w*|южные)\s*[:,]?\s*", "", rest)
        rest = re.sub(r"(?i)(?:тяк(?:\s*москва)?(?:\s*,?\s*люблино)?|люблино|москва)\s*[:,]?\s*", "", rest)
        rest = re.sub(r"(?i)(?:тк\s*)?садов[оа]д\w*\s*[:,]?\s*", "", rest)
        rest = re.sub(r"(?i)^(?:тк|рынок)\s*[:,]?\s*", "", rest)
        rest = clean_line(rest)
        if not rest or len(rest) > 60 or not re.search(r"\d", rest):
            continue
        if not STALL.search(rest) or re.search(r"(?i)\b(?:лет|руб|шт|₽|%)", rest):
            continue
        if re.fullmatch(r"(?i)[\d\s,.]*(?:этаж|этаже)?", rest):
            continue
        mk = mk or default
        if mk is None:
            continue
        return mk, rest
    return None, None

def parse_cat(text: str):
    m = re.search(r"(?:Прода[её]т|Продает)\s*:?\s*(.+?)(?:\n|$)", text, re.I)
    items = ""
    if m:
        items = clean_line(m.group(1))
    if not items:
        m = re.search(r"(?:Прода[её]т|Продает)\s*:?\s*\n((?:\s*[✅•\-]?\s*[^\n]{2,60}\n){1,6})", text, re.I)
        if m:
            items = ", ".join(clean_line(x) for x in m.group(1).splitlines() if clean_line(x))
    items = re.split(r"\bи т\.?\s?п\.?", items)[0].strip(" ,.;")
    return items[:140]

def parse_first_line(text: str) -> str:
    for raw in text.splitlines():
        l = clean_line(raw)
        if not l or re.match(r"(?i)(?:реклама|erid)", l):
            continue
        return l
    return ""

def public_tg(tgs):
    out = []
    for t in tgs or []:
        u = t.rstrip("/").split("/")[-1]
        if u.startswith("+"):
            continue
        if u.lower() in SKIP_TG or not re.fullmatch(r"[A-Za-z][A-Za-z0-9_]{4,31}", u):
            continue
        if re.fullmatch(r"\d+", u) or re.search(r"\d{10,}", u):
            continue
        link = f"https://t.me/{u}"
        if link not in out: out.append(link)
    return out

def norm_tg(tg): return (tg or "").strip().lower().rstrip("/").replace("https://","").replace("http://","")

def fmt_d(dt: datetime) -> str:
    return dt.astimezone(MSK).strftime("%d.%m.%Y")

def load_posts():
    best = {}
    seen_ids = set()
    for fn in ("tg_vitrines.jsonl", "tg_vitrines_deep.jsonl"):
        p = BASE / "raw" / fn
        if not p.exists(): continue
        for line in p.open(encoding="utf-8"):
            if not line.strip(): continue
            o = json.loads(line)
            k = (o["channel"], o["post_id"])
            if k in seen_ids: continue
            seen_ids.add(k)
            yield o

def main():
    rows = list(csv.DictReader(CSV_PATH.open(encoding="utf-8")))
    tgs_have = {norm_tg(r["tg_channel"]) for r in rows if r.get("tg_channel")}
    keys_have = set()
    for r in rows:
        c = canon(r.get("pavilion") or "")
        for m in markets_of(r.get("market") or ""):
            if c: keys_have.add((m, c))
    cands = {}
    st = Counter()
    for o in load_posts():
        text = o.get("text") or ""
        ch = o["channel"]
        if not re.search(r"(?i)поставщик|прода[её]т|📍|🏪|📌\s*место", text):
            st["skip_not_ad"] += 1; continue
        mk, pav = parse_place(text, ch)
        if not mk or not pav:
            st["skip_no_place"] += 1; continue
        try:
            dt = datetime.fromisoformat(o["date"].replace("Z", "+00:00"))
        except Exception:
            st["skip_no_date"] += 1; continue
        items = parse_cat(text)
        first = parse_first_line(text)
        b = bucket_of(first) or bucket_of(items) or bucket_of(text[:400])
        if ch in EDITORIAL and not b:
            st["skip_editorial_nocat"] += 1; continue
        if not b and not items:
            st["skip_nocat"] += 1; continue
        c = canon(pav)
        if len(c) < 3:
            st["skip_short_pav"] += 1; continue
        owns = public_tg(o.get("tgs"))
        vks = [v for v in (o.get("vks") or []) if "away.php" not in v and re.search(r"vk\.(?:com|ru)/[A-Za-z0-9_.]{3,}", v)]
        was = [w for w in (o.get("was") or []) if re.search(r"https://wa\.me/\d+$", w) and w in text]
        invites = [t for t in (o.get("tgs") or []) if t.rstrip("/").split("/")[-1].startswith("+") and not re.search(r"\d{10,}", t)]
        maxl = re.findall(r"https?://max\.ru/[^\s|]+", text)
        links = []
        for x in was + vks + owns[1:] + invites[:1] + maxl[:1]:
            x = x.rstrip(").,")
            if x not in links: links.append(x)
        key = (mk, c)
        prev = cands.get(key)
        rec = dict(mk=mk, pav=pav, c=c, dt=dt, ch=ch, pid=o["post_id"], items=items, first=first, bucket=b,
                   owns=owns, links=links, editorial=ch in EDITORIAL, text=text)
        if not prev or dt > prev["dt"]:
            if prev:  # keep contacts from older ad if newer has none
                for k2 in ("owns","links"):
                    if not rec[k2]: rec[k2] = prev[k2]
            cands[key] = rec
        else:
            for k2 in ("owns","links"):
                if not prev[k2]: prev[k2] = rec[k2]
    st["unique_candidates"] = len(cands)
    new_rows = []
    for (mk, c), r in sorted(cands.items(), key=lambda kv: kv[1]["dt"], reverse=True):
        if r["dt"] < MIN_DATE:
            st["skip_older_than_min_date"] += 1; continue
        if (mk, c) in keys_have:
            st["dup_market_pav"] += 1; continue
        own = r["owns"][0] if r["owns"] else ""
        if own and norm_tg(own) in tgs_have:
            st["dup_tg"] += 1; continue
        stall = r["pav"]
        if r["editorial"]:
            name = f"Точка {stall} (пост официального канала)"
        else:
            first = r["first"]
            first = re.sub(r"(?i)^(?:💁\S*\s*)?", "", first)
            first = re.split(r"[.!]\s", first)[0][:70].strip(" .,:;")
            if not first or re.match(r"(?i)(?:внимание|дорогие)", first):
                first = f"Поставщик: {r['bucket'] or 'товары'}"
            if len(first) < 8 and r["bucket"]:
                first = f"Поставщик: {r['bucket']}"
            name = f"{first} {stall}"[:120] if stall not in first else first[:120]
        cat = r["bucket"] + (": " + r["items"] if r["items"] else "") if r["bucket"] else r["items"]
        cat = cat[:170]
        alive = r["dt"] >= ALIVE_AFTER
        src = f"https://t.me/{r['ch']}/{r['pid']}"
        if own:
            note_v = f"Объявление в витрине @{r['ch']} от {fmt_d(r['dt'])}; у точки указан канал {own} (проверяется отдельно)."
        else:
            note_v = f"Объявление в витрине @{r['ch']} от {fmt_d(r['dt'])}; своего публичного Telegram-канала в посте нет."
        notes = (note_v + " Павильон и категория взяты из текста поста; телефон в посте есть, в CSV не заносился.") if not r["editorial"] else \
                (note_v + " Пост официального канала: название продавца не указано, категория по тексту поста; телефоны не заносились.")
        new_rows.append({
            "supplier_name": name, "market": mk, "pavilion": stall, "category": cat or "категория не указана",
            "tg_channel": own, "other_links": " | ".join(r["links"]), "source": src,
            "verified": "да" if (alive and not own) else "нет",
            "notes": notes + (f" ПРОВЕРКА (03.12.2026): verified={'да' if alive else 'нет'} — "
                              + ("открывается_и_живой" if alive else f"неактивен с {fmt_d(r['dt'])}") + f". verified: tg-пост витрины {fmt_d(r['dt'])}." if not own else ""),
        })
        if own:
            tgs_have.add(norm_tg(own))
        keys_have.add((mk, c))
        if len(new_rows) >= MAX_NEW: break
    st["new_rows"] = len(new_rows)
    st["by_market"] = dict(Counter(r["market"] for r in new_rows))
    allr = rows + new_rows
    tmp = CSV_PATH.with_suffix(".csv.tmp")
    with tmp.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS); w.writeheader()
        for r in allr: w.writerow({k: r.get(k,"") for k in FIELDS})
    tmp.replace(CSV_PATH)
    print(json.dumps(dict(st), ensure_ascii=False, indent=1), "total", len(allr))

main()
