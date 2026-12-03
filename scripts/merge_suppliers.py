#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Merge raw extracts into suppliers.csv with dedup. Safe to rerun."""
from __future__ import annotations

import csv
import json
import re
from pathlib import Path

BASE = Path("/workspace/supplier-aggregator/data")
CSV_PATH = BASE / "suppliers.csv"
FIELDS = [
    "supplier_name", "market", "pavilion", "category", "tg_channel",
    "other_links", "source", "verified", "notes",
]
GENERIC_NAMES = re.compile(
    r"^(поставщик(\s+рынка)?(\s+садовод)?|https?://|тк\s+садовод)\b",
    re.I,
)

def norm_tg(tg: str) -> str:
    t = (tg or "").strip().lower().rstrip("/")
    return t.replace("https://", "").replace("http://", "")

def better_name(name: str, pavilion: str, tgs: list[str], category: str) -> str:
    name = (name or "").strip()
    if name and not GENERIC_NAMES.search(name) and not name.lower().startswith("http") and len(name) >= 3:
        if "китай" not in name.lower() and "cargo" not in name.lower():
            return name[:120]
    if tgs:
        handle = tgs[0].rstrip("/").split("/")[-1]
        if handle and not handle.startswith("+"):
            return f"{handle} ({pavilion})"[:120]
    if category:
        return f"Поставщик: {category.split(',')[0].strip()} ({pavilion})"[:120]
    return f"Поставщик {pavilion}"[:120]

def load_csv():
    rows = []
    if CSV_PATH.exists():
        with CSV_PATH.open(encoding="utf-8") as f:
            rows = list(csv.DictReader(f))
    return rows

def keys_from(rows):
    tgs, keys = set(), set()
    for r in rows:
        if r.get("tg_channel"):
            tgs.add(norm_tg(r["tg_channel"]))
        keys.add(((r.get("supplier_name") or "").strip().lower(), (r.get("pavilion") or "").strip().lower()))
    return tgs, keys

def add(rows, tgs, keys, row, stats, source_tag):
    if not (row.get("supplier_name") and row.get("market") and row.get("pavilion") and row.get("category")):
        stats["skip_incomplete"] += 1
        return False
    k = (row["supplier_name"].strip().lower(), row["pavilion"].strip().lower())
    tg = norm_tg(row.get("tg_channel") or "")
    if tg and tg in tgs:
        stats["dup_tg"] += 1
        return False
    if k in keys:
        stats["dup_key"] += 1
        return False
    rows.append({f: row.get(f, "") for f in FIELDS})
    keys.add(k)
    if tg:
        tgs.add(tg)
    stats["added"] += 1
    stats[source_tag] = stats.get(source_tag, 0) + 1
    return True

def from_bazar_jsonl():
    path = BASE / "raw" / "sadovodbazar.jsonl"
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        rec = json.loads(line)
        if rec.get("ok") and rec.get("row"):
            yield rec["row"]

def from_baza_partners():
    path = BASE / "raw" / "sadovodbaza_partners.json"
    if not path.exists():
        return
    for c in json.loads(path.read_text(encoding="utf-8")):
        pav = (c.get("pavilion") or "").strip()
        name = (c.get("name") or "").strip()
        cats = c.get("categories") or []
        cat = "; ".join(x for x in cats if x and x != "Без категории") or "Категория не указана в карточке"
        if not pav or not name:
            continue
        links = []
        for v in c.get("vks") or []:
            if v not in links:
                links.append(v)
        tgs = c.get("tgs") or []
        tg = tgs[0] if tgs else ""
        for extra in tgs[1:]:
            if extra not in links:
                links.append(extra)
        page = c.get("page") or ""
        yield {
            "supplier_name": name,
            "market": "Садовод",
            "pavilion": pav,
            "category": cat,
            "tg_channel": tg,
            "other_links": " | ".join(links),
            "source": f"{c.get('source')} ; {page}".strip(" ;"),
            "verified": "нет",
            "notes": "Карточка партнёра sadovodbaza.ru (листинг postavshiki-sadovod), выгрузка 03.12.2026. Telegram в листинге чаще нет, контакт — ВК. Павильоны как на сайте. Телефоны не заносились.",
        }

def from_tg_posts():
    path = BASE / "raw" / "tg_vitrines.jsonl"
    if not path.exists():
        return
    # keep the newest post per tg or name+pav
    best = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        p = json.loads(line)
        pav = (p.get("pavilion") or "").strip()
        if not pav or len(pav) < 3:
            continue
        tgs = p.get("tgs") or []
        name = better_name(p.get("name") or "", pav, tgs, p.get("category") or "")
        cat = (p.get("category") or "").strip() or "Категория не указана в посте витрины"
        links = []
        for x in (p.get("was") or []) + (p.get("vks") or []) + tgs[1:]:
            if x and x not in links:
                links.append(x)
        if not (tgs or links):
            # still allowed: pavilion + source (the post)
            pass
        row = {
            "supplier_name": name,
            "market": p.get("market") or p.get("default_market") or "",
            "pavilion": pav,
            "category": cat,
            "tg_channel": tgs[0] if tgs else "",
            "other_links": " | ".join(links),
            "source": f"https://t.me/s/{p.get('channel')}" + (f" (пост {p.get('post_id')})" if p.get("post_id") else ""),
            "verified": "нет",
            "notes": f"Объявление в витрине @{p.get('channel')}, дата поста {p.get('date') or 'н/д'}. Павильон и контакты извлечены из текста поста. t.me/s/ самого канала точки в этой выгрузке не проверялся. Телефоны не заносились, только ссылки.",
            "_date": p.get("date") or "",
        }
        key = norm_tg(row["tg_channel"]) or (name.lower(), pav.lower())
        prev = best.get(key)
        if not prev or (row["_date"] > prev.get("_date") or ""):
            best[key] = row
    for row in best.values():
        row.pop("_date", None)
        yield row

def from_manual_maps():
    # small set collected from public map/search pages (no phones)
    extra = [
        {
            "supplier_name": "Шубы у Гены на Садоводе",
            "market": "Садовод",
            "pavilion": "линия Л1-19, павильон 5",
            "category": "Меха, шубы",
            "tg_channel": "",
            "other_links": "https://yandex.ru/maps/org/shuby_u_geny_na_sadovode/1349819555/",
            "source": "https://yandex.ru/maps/org/shuby_u_geny_na_sadovode/1349819555/",
            "verified": "нет",
            "notes": "Публичная карточка Яндекс Карт, павильон указан на странице организации. Telegram не указан. Телефон с карты в CSV не заносился.",
        },
        {
            "supplier_name": "Luxury (магазин одежды, Садовод)",
            "market": "Садовод",
            "pavilion": "ТЦ Садовод, этаж 2, павильон 2а-12",
            "category": "Женская одежда, одежда оптом",
            "tg_channel": "",
            "other_links": "https://yandex.ru/maps/org/luxury/203374473776/",
            "source": "https://yandex.ru/maps/org/luxury/203374473776/",
            "verified": "нет",
            "notes": "Публичная карточка Яндекс Карт. Telegram не указан. Телефон с карты в CSV не заносился.",
        },
        {
            "supplier_name": "1000 мелочей (ТЯК Москва, ряд Р)",
            "market": "ТЯК Москва",
            "pavilion": "Р ряд, павильоны Р-105–107, 1 этаж",
            "category": "Хозтовары, 1000 мелочей, товары для дома",
            "tg_channel": "",
            "other_links": "https://2gis.ru/moscow/firm/70000001074344690",
            "source": "https://2gis.ru/moscow/firm/70000001074344690",
            "verified": "нет",
            "notes": "Карточка 2ГИС. На 2ГИС пометка, что компания давно не обновляла данные. Telegram не указан. Телефон в CSV не заносился.",
        },
        {
            "supplier_name": "Павильон П-25 ТЯК Москва Электроника и 1000 мелочей",
            "market": "ТЯК Москва",
            "pavilion": "первый этаж, линия П-25, вход 7-7А-8",
            "category": "Электроника, 1000 мелочей",
            "tg_channel": "https://t.me/afkas9999",
            "other_links": "https://wa.me/79859603027",
            "source": "https://t.me/afkas9999 ; https://tg.me/afkas9999",
            "verified": "нет",
            "notes": "Канал указывает адрес ТЯК Москва, линия П-25. 1 303 подписчика в превью t.me (найден 03.12.2026). t.me/s/ в этой партии не проверялся.",
        },
        {
            "supplier_name": "Тяк Москва Технолайн Б-95 (прямые продажи с фабрики)",
            "market": "ТЯК Москва",
            "pavilion": "Технолайн, строение 30, павильон Б-95",
            "category": "Товары с фабрики (категория в описании канала не детализирована)",
            "tg_channel": "https://t.me/postavkisfabrikii",
            "other_links": "",
            "source": "https://t.me/postavkisfabrikii",
            "verified": "нет",
            "notes": "В описании канала: Тихорецкий бульвар 1, строение 30, Технолайн, павильон Б-95. WhatsApp в описании есть, в CSV не дублировался номером, только если будет wa.me после проверки. t.me/s/ не проверялся в этой записи-заготовке.",
        },
    ]
    for r in extra:
        yield r

def write(rows):
    tmp = CSV_PATH.with_suffix(".csv.tmp")
    with tmp.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        for r in rows:
            w.writerow({k: r.get(k, "") for k in FIELDS})
    tmp.replace(CSV_PATH)

def main():
    rows = load_csv()
    tgs, keys = keys_from(rows)
    stats = {"start": len(rows), "added": 0, "dup_tg": 0, "dup_key": 0, "skip_incomplete": 0}
    for row in from_bazar_jsonl():
        add(rows, tgs, keys, row, stats, "from_sadovodbazar")
    for row in from_baza_partners():
        add(rows, tgs, keys, row, stats, "from_sadovodbaza")
    for row in from_tg_posts():
        add(rows, tgs, keys, row, stats, "from_tg_vitrines")
    for row in from_manual_maps():
        add(rows, tgs, keys, row, stats, "from_maps")
    write(rows)
    stats["end"] = len(rows)
    print(json.dumps(stats, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
