#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Add sadovodbaza.ru partner cards (raw/sadovodbaza_partners.json) to suppliers.csv with dedup (tg username, market+canonical pavilion, name+pavilion)."""
import csv, json, re
from pathlib import Path
BASE = Path("/workspace/supplier-aggregator/data"); CSV_PATH = BASE / "suppliers.csv"
FIELDS = ["supplier_name","market","pavilion","category","tg_channel","other_links","source","verified","notes"]
LAT = str.maketrans({"a":"а","c":"с","e":"е","o":"о","p":"р","x":"х","k":"к","m":"м","t":"т","b":"в","h":"н","y":"у"})
def canon(p):
    s = (p or "").lower().replace("ё","е").translate(LAT)
    s = re.sub(r"(?:корпус|корп\.?|к/б)\s*[а-яa-z]?(?![а-я])", " ", s)
    s = re.sub(r"этаж\s*\d*|\d\s*этаж|вход\s*\w?|ряд|линия|лин\.?|павильоны?|пав\.?|место|секция|ст\b|тк\b", " ", s)
    return re.sub(r"[^0-9а-я]", "", s)
def ntg(t): return (t or "").strip().lower().rstrip("/").replace("https://","")
rows = list(csv.DictReader(CSV_PATH.open(encoding="utf-8")))
tgs = {ntg(r["tg_channel"]) for r in rows if r["tg_channel"]}
keys = set()
for r in rows:
    c = canon(r["pavilion"])
    for m in [x.strip() for x in r["market"].split("/")]:
        if c: keys.add((m, c))
names = {(r["supplier_name"].strip().lower(), r["pavilion"].strip().lower()) for r in rows}
added = dup = 0
for c in json.loads((BASE/"raw"/"sadovodbaza_partners.json").read_text(encoding="utf-8")):
    pav = (c.get("pavilion") or "").strip(); name = (c.get("name") or "").strip()
    cats = [x for x in (c.get("categories") or []) if x and x != "Без категории"]
    if not (pav and name and cats and c.get("card_ok")): continue
    tg = (c.get("tgs") or [""])[0]
    links = []
    for x in (c.get("vks") or []) + (c.get("was") or []) + (c.get("tgs") or [])[1:]:
        if x not in links: links.append(x)
    k = ("Садовод", canon(pav))
    if (tg and ntg(tg) in tgs) or k in keys or (name.lower(), pav.lower()) in names:
        dup += 1; continue
    badge = "есть бейдж сайта «Подтверждённый магазин» (без даты активности)" if c.get("badge_confirmed") else "бейджа «Подтверждённый магазин» нет"
    rows.append({"supplier_name": name, "market": "Садовод", "pavilion": pav, "category": "; ".join(cats)[:170],
        "tg_channel": tg, "other_links": " | ".join(links), "source": c["page"], "verified": "нет",
        "notes": f"Карточка партнёра sadovodbaza.ru открывалась 03.12.2026; {badge}. Павильон как на карточке. Телефоны в CSV не заносились (если есть wa.me — ссылка с сайта)."})
    keys.add(k); names.add((name.lower(), pav.lower()))
    if tg: tgs.add(ntg(tg))
    added += 1
tmp = CSV_PATH.with_suffix(".csv.tmp")
with tmp.open("w", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, fieldnames=FIELDS); w.writeheader()
    for r in rows: w.writerow({k: r.get(k, "") for k in FIELDS})
tmp.replace(CSV_PATH)
print("added", added, "dup", dup, "total", len(rows))
