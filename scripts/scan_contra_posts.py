#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Mark rows whose vitrine post text contains replica / 1:1 / foreign-brand signals with the word «контрафакт» in notes."""
import csv, json, re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from verify_suppliers import contra_from_text
BASE = Path("/workspace/supplier-aggregator/data")
posts = {}
for fn in ("tg_vitrines.jsonl", "tg_vitrines_deep.jsonl"):
    for l in (BASE/"raw"/fn).open(encoding="utf-8"):
        o = json.loads(l); posts[(o["channel"], o["post_id"])] = o.get("text") or ""
rows = list(csv.DictReader((BASE/"suppliers.csv").open(encoding="utf-8")))
F = list(rows[0].keys()); n = 0; hits = []
for r in rows:
    m = re.match(r"https://t\.me/([A-Za-z0-9_]+)/(\d+)$", r["source"] or "")
    if not m: continue
    t = posts.get((m.group(1), int(m.group(2))), "")
    if t and contra_from_text(t) and "контрафакт" not in r["notes"].lower():
        r["notes"] = (r["notes"] + " контрафакт: в тексте объявления витрины признаки реплики / «1:1» / чужого бренда.").strip()
        n += 1; hits.append((r["supplier_name"], r["market"], r["pavilion"]))
with (BASE/"suppliers.csv").open("w", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, fieldnames=F); w.writeheader(); w.writerows(rows)
print("marked", n); print(hits)
