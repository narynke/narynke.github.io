#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Open each sadovodbaza.ru partner card (/s/<slug>), pause 0.5 s, extract own TG / VK / wa.me links. No login."""
import json, re, time, urllib.request
from pathlib import Path
P = Path("/workspace/supplier-aggregator/data/raw/sadovodbaza_partners.json")
UA = "Mozilla/5.0 (compatible; research-bot/1.0)"
d = json.loads(P.read_text(encoding="utf-8"))
for i, c in enumerate(d, 1):
    try:
        req = urllib.request.Request(c["page"], headers={"User-Agent": UA})
        html = urllib.request.urlopen(req, timeout=25).read().decode("utf-8", "replace")
        c["card_ok"] = True
    except Exception as e:
        c["card_ok"] = False; c["card_err"] = str(e)[:80]; time.sleep(0.5); continue
    tgs = []
    for u in re.findall(r'https?://t\.me/([A-Za-z0-9_]{5,32})', html):
        if u.lower() in {"sadovodbaza", "share", "iv"}: continue
        l = f"https://t.me/{u}"
        if l not in tgs: tgs.append(l)
    was = []
    for u in re.findall(r'https://wa\.me/(\d{10,15})', html):
        l = f"https://wa.me/{u}"
        if l not in was: was.append(l)
    vks = []
    for u in re.findall(r'https?://(?:vk\.com|vk\.ru)/[A-Za-z0-9_.]+', html):
        if "sadovodbaza_ru" in u: continue
        if u not in vks: vks.append(u)
    c["tgs"] = tgs; c["was"] = was; c["vks"] = vks or c.get("vks", [])
    c["badge_confirmed"] = "Подтверждённый магазин" in html
    time.sleep(0.5)
P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
print("done", len(d), "with tg", sum(1 for c in d if c.get("tgs")), "ok", sum(1 for c in d if c.get("card_ok")), "badge", sum(1 for c in d if c.get("badge_confirmed")))
