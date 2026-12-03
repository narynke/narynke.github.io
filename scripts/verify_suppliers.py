#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Verify suppliers.csv: t.me/s/ (and other links) open? supplier alive? Fix market/pavilion if clearly stated.
Pauses between requests. No auth, no protection bypass.
"""
from __future__ import annotations

import csv
import json
import re
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone, timedelta
from html import unescape
from pathlib import Path

MSK = timezone(timedelta(hours=3))
UA = "Mozilla/5.0 (compatible; research-bot/1.0)"
BASE = Path("/workspace/supplier-aggregator/data")
CSV_PATH = BASE / "suppliers.csv"
OUT_TG = BASE / "raw" / "verify_tg.jsonl"
OUT_HTTP = BASE / "raw" / "verify_http.jsonl"
PAUSE = 0.45
ALIVE_AFTER = datetime(2026, 6, 3, tzinfo=timezone.utc)  # 6 months before 03.12.2026
FIELDS = [
    "supplier_name", "market", "pavilion", "category", "tg_channel",
    "other_links", "source", "verified", "notes",
]
CONTRA_RE = re.compile(
    r"(реплик|replica|replika|\b1:1\b(?![.,:]?\d)|один в один|люкс[\s-]?копи|копия часов|"
    r"контрафакт|fake\s*brand)",
    re.I,
)
BRAND_HINT_RE = re.compile(
    r"\b(Loro Piana|Canali|AirPods|Dyson|Nike|Puma|New Balance|Apple Pencil|"
    r"iPhone|как айфон|как iPhone)\b",
    re.I,
)

# каналы, где слово «реплика» относится к обзору инструмента, а не к товару на продажу (проверено вручную)
NOT_CONTRA = {"dshimsk"}

TG_USER_RE = re.compile(
    r"(?:t(?:elegram)?\.me)/(?:s/)?(@)?([A-Za-z0-9_]{5,32})"
)


def now_msk() -> str:
    return datetime.now(MSK).strftime("%d.%m.%Y, %H:%M МСК")


def fetch(url: str, timeout: int = 20) -> tuple[int, str, str]:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.geturl(), r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        body = ""
        try:
            body = e.read().decode("utf-8", "replace")
        except Exception:
            body = ""
        return e.code, getattr(e, "url", url) or url, body


def tg_username(url: str) -> str | None:
    if not url:
        return None
    m = TG_USER_RE.search(url)
    if not m:
        return None
    u = m.group(2)
    if u.lower() in {"share", "iv", "addstickers", "socks", "proxy", "joinchat"}:
        return None
    return u


def parse_tme(html: str) -> dict:
    title = ""
    m = re.search(r'<div class="tgme_page_title[^"]*"[^>]*>\s*(?:<span[^>]*>)?([^<]+)', html)
    if m:
        title = unescape(m.group(1)).strip()
    extra = ""
    m = re.search(r'<div class="tgme_page_extra"[^>]*>([^<]+)', html)
    if m:
        extra = " ".join(unescape(m.group(1)).split())
    desc = ""
    m = re.search(r'<div class="tgme_page_description"[^>]*>(.*?)</div>', html, re.S)
    if m:
        desc = unescape(re.sub(r"<[^>]+>", " ", m.group(1)))
        desc = " ".join(desc.split())
    subs = None
    m = re.search(r"([\d\s\u00a0]+)\s*(subscribers|members|подписчик|участник)", extra, re.I)
    if m:
        try:
            subs = int(re.sub(r"\D", "", m.group(1)))
        except ValueError:
            subs = None
    return {"title": title, "extra": extra, "description": desc, "subscribers": subs}


def parse_s_preview(html: str, final_url: str) -> dict:
    has = ("tgme_channel_info" in html or "tgme_widget_message" in html) and "/s/" in (final_url or "")
    dates = []
    for d in re.findall(r'datetime="([^"]+)"', html):
        try:
            dates.append(datetime.fromisoformat(d.replace("Z", "+00:00")))
        except ValueError:
            continue
    last = max(dates) if dates else None
    # collect text for pavilion / contra
    texts = []
    for tm in re.findall(r'class="tgme_widget_message_text[^"]*"[^>]*>(.*?)</div>', html, re.S)[:8]:
        t = unescape(re.sub(r"<[^>]+>", " ", tm))
        texts.append(" ".join(t.split()))
    return {
        "preview": bool(has),
        "last_post": last.isoformat() if last else None,
        "last_post_dt": last,
        "sample_texts": texts,
    }


_CUT_PAV = re.compile(
    r"(?:[\U0001F300-\U0001FAFF]|[\u2600-\u27BF]|📌|📍|✅|❤|🤍|✨|💕|✿|💬|💰|🛒|🚚|"
    r"https?://|t\.me/|подписывай|сотруднича|отправк|заказ\s*принима|"
    r"официальный сайт|whats?app|ватсап|для заказа|наш telegram|наш вк|"
    r"минимальн(?:ый)?\s+заказ)",
    re.I,
)
_PAV_SHAPE = re.compile(
    r"(?i)(?:корпус|корп\.?|к/б|кб|линия|лин\.?|ряд|пав(?:ильон)?\.?|место|секц|"
    r"вход|[СC]Т\s*\d|[12]?[А-ЯA-Za-z]-?\d{1,3}|\d{1,2}[-–/]\d{1,3})"
)
_JUNK_PAV = re.compile(
    r"https?://|t\.me/|@\w+|подписывай|сотруднича|отправк|whats?app|ватсап|"
    r"официальн\w*\s+сайт|прямое?\s+импорт|поиск одежды",
    re.I,
)


def sanitize_pavilion(val: str) -> str:
    if not val:
        return ""
    val = _CUT_PAV.split(val, maxsplit=1)[0]
    val = re.sub(r"\s+", " ", val).strip(" .,:;·-|\"'«»()✅")
    if not val or len(val) > 70 or not re.search(r"\d", val):
        return ""
    if _JUNK_PAV.search(val) or not _PAV_SHAPE.search(val):
        return ""
    if len(val.split()) > 12:
        return ""
    # reject market-only phrases without a stall number pattern
    if re.fullmatch(r"(?:тк\s*)?(?:садовод|тяк(?:\s*москва)?|южные ворота)[\s,]*", val, re.I):
        return ""
    return val


def extract_pavilion_from_text(text: str) -> str:
    if not text:
        return ""
    pats = [
        r"(?:корпус\s*[А-ЯA-ZА-Я][^.\n]{0,40}?(?:пав(?:ильон)?\.?\s*[\w\-–/]+|(?:линия|ряд|этаж)\s*[\w\-]+(?:[^.\n]{0,30}пав(?:ильон)?\.?\s*[\w\-–/]+)?|[12]?[А-ЯA-Z]-?\d{1,3}(?:[-–/]\d{1,3})?))",
        r"(?:линия|ряд)\s*[\w\-]+[^.\n]{0,40}?(?:пав(?:ильон)?\.?|место|секц(?:ия)?)\s*[\w\-–/]+",
        r"(?:пав(?:ильон)?\.?|место|секц(?:ия)?)\s*[\w\-–/]{1,20}",
        r"(?:[СC]Т)\s?\d[-–]?\d{1,3}(?:[-–/]\d{1,3})?",
        r"\b[12]?[А-ЯA-Z]-?\d{1,3}(?:[-–/]\d{1,3})?\b",
        r"\b\d{1,2}[-–/]\d{1,3}(?:[-–/]\d{1,3})?\b",
    ]
    for pat in pats:
        m = re.search(pat, text, re.I)
        if m:
            val = sanitize_pavilion(m.group(0))
            if val:
                return val
    # looser: after 📍/Место, then sanitize
    m = re.search(r"(?:📍|📌|Место|Адрес)\s*[:：]?\s*([^\n]{3,80})", text, re.I)
    if m:
        val = sanitize_pavilion(m.group(1))
        if val:
            return val
    return ""


def pavilion_tokens(s: str) -> set[str]:
    """Normalized address tokens for comparison (27-10, 2д-68, линия-25)."""
    if not s:
        return set()
    t = s.lower().replace("ё", "е").replace("–", "-").replace("—", "-")
    out: set[str] = set()
    for m in re.finditer(r"(?:^|[^\d])(\d{1,2})-(\d{1,3})(?:-(\d{1,3}))?", t):
        tok = f"{m.group(1)}-{m.group(2)}"
        if m.group(3):
            tok += f"-{m.group(3)}"
        out.add(tok)
    for m in re.finditer(r"\b([12]?[а-яa-z])-?(\d{1,3})(?:-(\d{1,3}))?", t):
        tok = f"{m.group(1)}-{m.group(2)}"
        if m.group(3):
            tok += f"-{m.group(3)}"
        out.add(tok)
    for m in re.finditer(r"(?:линия|лин|ряд)\s*[:.]?\s*(\d{1,3})", t):
        out.add(f"линия-{m.group(1)}")
    for m in re.finditer(r"(?:пав(?:ильон)?ы?|место|секц(?:ия)?)\s*[:.]?\s*(\d{1,3}(?:[-/]\d{1,3})?)", t):
        out.add("пав-" + m.group(1).replace("/", "-"))
    for m in re.finditer(r"(?:ст|cт)\s*[:.]?\s*(\d{1,2}[-/]?\d{1,3}(?:[-/]\d{1,3})?)", t):
        out.add("ст-" + re.sub(r"[^\d]+", "-", m.group(1)).strip("-"))
    return out


def pavilions_compatible(old: str, new: str) -> str:
    """same / refine / conflict / empty."""
    if not new:
        return "empty"
    if not old:
        return "fill"
    on = set(re.findall(r"\d{2,}", old)); nn = set(re.findall(r"\d{2,}", new))
    if on and nn:
        return "same" if (on & nn) else "conflict"
    o, n = pavilion_tokens(old), pavilion_tokens(new)
    if not o or not n:
        return "unclear"
    if o & n:
        # only "refine" when the channel text adds tokens the row does not already have
        if n <= o:
            return "same"
        if o <= n and (n - o):
            return "refine"
        return "refine"
    return "conflict"


def market_points_in_text(text: str) -> list[str]:
    """Markets that appear as a place of trade, not just delivery mentions."""
    t = text or ""
    # cut delivery clauses so "отправка ... ТЯК" does not count
    t = re.split(r"отправк\w*|доставк\w*|автобус", t, maxsplit=1, flags=re.I)[0]
    found = []
    if re.search(r"садовод", t, re.I):
        found.append("Садовод")
    if re.search(r"тяк(?:\s*москва)?|люблино", t, re.I):
        found.append("ТЯК Москва")
    if re.search(r"южные\s*ворот", t, re.I):
        found.append("Южные ворота")
    return found


def detect_market(text: str) -> str:
    t = (text or "").lower()
    has_s = "садовод" in t
    has_tyak = "тяк" in t or "люблино" in t
    has_y = "южные ворот" in t or "тк южные" in t
    flags = [has_s, has_tyak, has_y]
    if sum(flags) >= 2:
        parts = []
        if has_s:
            parts.append("Садовод")
        if has_tyak:
            parts.append("ТЯК Москва")
        if has_y:
            parts.append("Южные ворота")
        return " / ".join(parts)
    if has_y:
        return "Южные ворота"
    if has_tyak:
        return "ТЯК Москва"
    if has_s:
        return "Садовод"
    return ""


def fmt_dt(dt: datetime | None) -> str:
    if not dt:
        return "н/д"
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    local = dt.astimezone(MSK)
    return local.strftime("%d.%m.%Y, %H:%M МСК")


def is_alive(dt: datetime | None) -> bool:
    if not dt:
        return False
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt >= ALIVE_AFTER


def load_done_users() -> set[str]:
    done = set()
    if OUT_TG.exists():
        for line in OUT_TG.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            try:
                rec = json.loads(line)
                if rec.get("username"):
                    done.add(rec["username"].lower())
            except json.JSONDecodeError:
                continue
    return done


def verify_username(username: str) -> dict:
    rec = {"username": username, "checked_at": now_msk()}
    # t.me page for title/subs
    try:
        status, final, html = fetch(f"https://t.me/{username}")
        rec["tme_status"] = status
        rec["tme_final"] = final
        rec.update(parse_tme(html))
    except Exception as e:
        rec["tme_error"] = f"{type(e).__name__}: {e}"
    time.sleep(PAUSE)
    try:
        status, final, html = fetch(f"https://t.me/s/{username}")
        rec["s_status"] = status
        rec["s_final"] = final
        preview = parse_s_preview(html, final)
        rec["preview"] = preview["preview"]
        rec["last_post"] = preview["last_post"]
        rec["sample_texts"] = preview["sample_texts"]
        rec["_last_dt"] = preview["last_post_dt"].isoformat() if preview["last_post_dt"] else None
    except urllib.error.HTTPError as e:
        rec["s_status"] = e.code
        rec["preview"] = False
        rec["s_error"] = f"HTTP {e.code}"
    except Exception as e:
        rec["s_error"] = f"{type(e).__name__}: {e}"
        rec["preview"] = False
    return rec


def collect_usernames(rows: list[dict]) -> list[str]:
    seen = []
    have = set()
    for r in rows:
        u = tg_username(r.get("tg_channel") or "")
        if u and u.lower() not in have:
            have.add(u.lower())
            seen.append(u)
    return seen


def check_all_tg(usernames: list[str]) -> None:
    done = load_done_users()
    print(f"tg to check={len(usernames)} already={len(done)} start={now_msk()}", flush=True)
    OUT_TG.parent.mkdir(parents=True, exist_ok=True)
    with OUT_TG.open("a", encoding="utf-8") as out:
        for i, u in enumerate(usernames, 1):
            if u.lower() in done:
                continue
            try:
                rec = verify_username(u)
            except urllib.error.HTTPError as e:
                print(f"HTTP {e.code} at {u} — stop TG checks", flush=True)
                out.write(json.dumps({"username": u, "stopped": True, "http": e.code, "checked_at": now_msk()}, ensure_ascii=False) + "\n")
                out.flush()
                if e.code in (429, 403):
                    return
                continue
            # drop non-serializable
            rec.pop("_last_dt_obj", None)
            out.write(json.dumps(rec, ensure_ascii=False, default=str) + "\n")
            out.flush()
            done.add(u.lower())
            if i % 20 == 0:
                print(f"tg progress {i}/{len(usernames)} {now_msk()}", flush=True)
            time.sleep(PAUSE)
    print(f"tg checks done {now_msk()}", flush=True)


def load_tg_index() -> dict:
    idx = {}
    if not OUT_TG.exists():
        return idx
    for line in OUT_TG.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        rec = json.loads(line)
        if rec.get("username"):
            idx[rec["username"].lower()] = rec
    return idx


def load_bazar_index() -> dict:
    """slug or source url -> last_synced, address, name."""
    path = BASE / "raw" / "sadovodbazar.jsonl"
    idx = {}
    if not path.exists():
        return idx
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        rec = json.loads(line)
        url = rec.get("url") or ""
        raw = rec.get("raw") or {}
        info = {
            "ok": rec.get("ok"),
            "last_synced_at": raw.get("last_synced_at"),
            "market_address": raw.get("market_address"),
            "name": raw.get("name"),
            "url": url,
        }
        if url:
            idx[url.rstrip("/")] = info
        slug = rec.get("slug")
        if slug:
            idx[slug] = info
    return idx


def parse_synced(s: str | None) -> datetime | None:
    if not s:
        return None
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%dT%H:%M:%S", "%Y-%m-%d"):
        try:
            dt = datetime.strptime(s[:19], fmt)
            # catalog timestamps are Moscow-naive in samples
            return dt.replace(tzinfo=MSK).astimezone(timezone.utc)
        except ValueError:
            continue
    return None


def contra_from_text(*parts: str) -> bool:
    blob = " ".join(p for p in parts if p)
    if CONTRA_RE.search(blob):
        return True
    # чужие бренды в постах/описании — только явные совпадения, не время вроде 11:15
    if re.search(r"\bLoro Piana\b|\bCanali\b", blob, re.I):
        return True
    return False


def fmt_d(dt) -> str:
    if dt is None:
        return "н/д"
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(MSK).strftime("%d.%m.%Y")


def post_evidence(notes: str):
    """Date of the vitrine ad stored by merge_tg_posts.py in notes, or None."""
    m = re.search(r"Объявление в витрине @(\S+?) от (\d{2})\.(\d{2})\.(\d{4})", notes or "")
    if not m:
        return None, None
    d, mo, y = int(m.group(2)), int(m.group(3)), int(m.group(4))
    return m.group(1), datetime(y, mo, d, 12, 0, tzinfo=MSK).astimezone(timezone.utc)


def apply_to_csv() -> dict:
    rows = list(csv.DictReader(CSV_PATH.open(encoding="utf-8")))
    tg_idx = load_tg_index()
    bazar_idx = load_bazar_index()
    stats = {
        "total": len(rows),
        "yes": 0,
        "no": 0,
        "reasons": {},
        "contra": 0,
        "pav_fixed": 0,
        "pav_filled": 0,
        "pav_conflict": 0,
        "tg_mismatch": 0,
        "market_fixed": 0,
        "markets": {},
        "yes_by_market": {},
        "no_by_market": {},
    }

    def bump(reason: str):
        stats["reasons"][reason] = stats["reasons"].get(reason, 0) + 1

    out_rows = []
    for r in rows:
        notes_old = r.get("notes") or ""
        notes_old = re.sub(r"(?m)^ПРОВЕРКА:.*$", "", notes_old).strip()
        notes_old = re.sub(r"\s*ПРОВЕРКА \(03\.12\.2026[^)]*\):.*$", "", notes_old).strip()
        user = tg_username(r.get("tg_channel") or "")
        reason = ""
        verified = "нет"
        extra_notes = []
        last_info = ""
        subs_info = ""
        pred_contra = contra_from_text(notes_old, r.get("supplier_name") or "", r.get("category") or "")
        vtag = ""
        ev_ch, ev_dt = post_evidence(notes_old)

        if user:
            info = tg_idx.get(user.lower())
            if not info or info.get("stopped"):
                reason = "не открывается"
                extra_notes.append("Проверка t.me/s/: нет результата (не проверен или остановлен).")
            elif info.get("preview"):
                last = None
                if info.get("last_post"):
                    try:
                        last = datetime.fromisoformat(info["last_post"].replace("Z", "+00:00"))
                    except ValueError:
                        last = None
                last_info = f"Последний пост в превью: {fmt_dt(last)}."
                if info.get("subscribers") is not None:
                    subs_info = f"Подписчики t.me: {info['subscribers']}."
                blob = " ".join([info.get("description") or "", info.get("title") or ""] + (info.get("sample_texts") or []))
                if contra_from_text(blob, notes_old) and user.lower() not in NOT_CONTRA:
                    pred_contra = True
                # pavilion/market: only clean, clearly stated addresses; no marketing text
                bio = (info.get("description") or "") + " " + (info.get("title") or "")
                pav_src = extract_pavilion_from_text(bio)
                old_pav = (r.get("pavilion") or "").strip()
                old_mkt = (r.get("market") or "").strip()
                rel = pavilions_compatible(old_pav, pav_src)
                tg_mismatch = False
                if rel == "fill":
                    r["pavilion"] = pav_src
                    stats["pav_filled"] = stats.get("pav_filled", 0) + 1
                    extra_notes.append(f"Павильон дополнен из описания канала: {pav_src}.")
                elif rel == "refine":
                    r["pavilion"] = pav_src
                    stats["pav_fixed"] += 1
                    extra_notes.append(f"Павильон уточнён по описанию канала: было «{old_pav}», стало «{pav_src}».")
                elif rel == "conflict":
                    stats["pav_conflict"] = stats.get("pav_conflict", 0) + 1
                    extra_notes.append(
                        f"В описании канала указано «{pav_src}», в записи было «{old_pav}» — не менял, источники расходятся."
                    )
                    # possible wrong channel: bio address vs name/pavilion of this row
                    name_tok = pavilion_tokens((r.get("supplier_name") or "") + " " + old_pav)
                    title_tok = pavilion_tokens((info.get("title") or "") + " " + (info.get("description") or ""))
                    if name_tok and title_tok and not (name_tok & title_tok):
                        tg_mismatch = True
                        stats["tg_mismatch"] = stats.get("tg_mismatch", 0) + 1
                        extra_notes.append(
                            "Указанный Telegram, похоже, принадлежит другой точке (название/павильон в канале не совпадают с записью)."
                        )
                # market: only add a second market if it is stated as a shop location
                if not tg_mismatch:
                    points = []
                    for rx, name in (
                        (r"садовод", "Садовод"),
                        (r"тяк(?:\s*москва)?|люблино", "ТЯК Москва"),
                        (r"южные\s*ворот", "Южные ворота"),
                    ):
                        loc = re.search(
                            rf"(?:📍|📌|павильон|секц(?:ия)?|место|магазин|точка)[^\n]{{0,40}}(?:{rx})|(?:{rx})[^\n]{{0,40}}(?:📍|📌|павильон|секц(?:ия)?|место|магазин|точка)",
                            re.split(r"отправк\w*|доставк\w*|автобус", bio, maxsplit=1, flags=re.I)[0],
                            re.I,
                        )
                        if loc:
                            points.append(name)
                    if points:
                        # keep existing markets, add only newly evidenced ones
                        old_parts = [x.strip() for x in old_mkt.split("/") if x.strip()]
                        merged = []
                        for n in ("Садовод", "ТЯК Москва", "Южные ворота"):
                            if n in old_parts or n in points:
                                merged.append(n)
                        new_mkt = " / ".join(merged)
                        if new_mkt and old_mkt and new_mkt != old_mkt and len(merged) >= len(old_parts):
                            r["market"] = new_mkt
                            stats["market_fixed"] += 1
                            extra_notes.append(f"Рынок уточнён по описанию канала: было «{old_mkt}», стало «{new_mkt}».")
                if tg_mismatch:
                    # do not verify this row by a channel that looks like another shop
                    bazar_fb = None
                    for part in re.findall(
                        r"https://sadovodbazar.ru/supplier/[^/\s]+/?",
                        (r.get("source") or "") + " " + (r.get("other_links") or ""),
                    ):
                        bazar_fb = bazar_idx.get(part.rstrip("/")) or bazar_idx.get(part.rstrip("/").split("/")[-1])
                        if bazar_fb:
                            break
                    if not bazar_fb:
                        m = re.search(r"sadovodbazar.ru/supplier/([^/\s]+)", r.get("source") or "")
                        if m:
                            bazar_fb = bazar_idx.get(m.group(1))
                    if bazar_fb and bazar_fb.get("ok"):
                        synced = parse_synced(bazar_fb.get("last_synced_at"))
                        last_info = (
                            (last_info + " " if last_info else "")
                            + f"Синхронизация каталога sadovodbazar.ru: {bazar_fb.get('last_synced_at') or 'н/д'}."
                        )
                        if is_alive(synced):
                            verified = "да"
                            reason = "открывается_и_живой"
                            vtag = f"verified: каталог {fmt_d(synced)}"
                        else:
                            reason = f"неактивен с {fmt_dt(synced)}" if synced else "нет ссылки для проверки"
                    elif ev_dt:
                        reason = "открывается_и_живой" if is_alive(ev_dt) else f"неактивен с {fmt_dt(ev_dt)}"
                        if is_alive(ev_dt):
                            verified = "да"
                            vtag = f"verified: tg-пост {fmt_d(ev_dt)} (витрина @{ev_ch})"
                        extra_notes.append(f"Активность по объявлению в витрине @{ev_ch} от {fmt_d(ev_dt)}; канал точки с этим павильоном не сверен.")
                    else:
                        reason = "нет ссылки для проверки"
                        extra_notes.append("Активность именно этой точки по каналу подтвердить нельзя.")
                elif is_alive(last):
                    verified = "да"
                    reason = "открывается_и_живой"
                    vtag = f"verified: tg-пост {fmt_d(last)} (канал точки)"
                else:
                    reason = f"неактивен с {fmt_dt(last)}" if last else "неактивен с н/д"
                    if ev_dt and is_alive(ev_dt):
                        extra_notes.append(f"Канал точки: {reason}; но объявление в витрине @{ev_ch} свежее ({fmt_d(ev_dt)}).")
                        verified = "да"
                        reason = "открывается_и_живой"
                        vtag = f"verified: tg-пост {fmt_d(ev_dt)} (витрина @{ev_ch})"
            else:
                reason = "не открывается"
                extra_notes.append("Публичное превью t.me/s/ не открывается (чат, редирект или ошибка).")
                if info.get("subscribers") is not None:
                    subs_info = f"Страница t.me открывается, {info['subscribers']} подписчиков/участников, но превью постов нет."
                if ev_dt and is_alive(ev_dt):
                    extra_notes.append(f"Активность подтверждена свежим объявлением в витрине @{ev_ch} ({fmt_d(ev_dt)}).")
                    verified = "да"
                    reason = "открывается_и_живой"
                    vtag = f"verified: tg-пост {fmt_d(ev_dt)} (витрина @{ev_ch})"
        else:
            # no public TG channel
            src = (r.get("source") or "").split(";")[0].strip()
            bazar = None
            for part in re.findall(r"https://sadovodbazar.ru/supplier/[^/\s]+/?", (r.get("source") or "") + " " + (r.get("other_links") or "")):
                bazar = bazar_idx.get(part.rstrip("/")) or bazar_idx.get(part.rstrip("/").split("/")[-1])
                if bazar:
                    break
            if not bazar:
                m = re.search(r"sadovodbazar.ru/supplier/([^/\s]+)", r.get("source") or "")
                if m:
                    bazar = bazar_idx.get(m.group(1))
            if bazar and bazar.get("ok"):
                synced = parse_synced(bazar.get("last_synced_at"))
                last_info = f"Карточка sadovodbazar.ru открывалась при выгрузке; синхронизация каталога: {bazar.get('last_synced_at') or 'н/д'}."
                if bazar.get("market_address"):
                    old_pav = (r.get("pavilion") or "").strip()
                    new_pav = bazar["market_address"].strip()
                    if new_pav and not old_pav:
                        r["pavilion"] = new_pav
                        stats["pav_fixed"] += 1
                        extra_notes.append(f"Павильон дополнен из карточки каталога: {new_pav}.")
                if is_alive(synced):
                    verified = "да"
                    reason = "открывается_и_живой"
                    vtag = f"verified: каталог {fmt_d(synced)}"
                else:
                    reason = f"неактивен с {fmt_dt(synced)}" if synced else "нет ссылки для проверки"
                    if not synced:
                        extra_notes.append("Страница каталога есть, но даты активности поставщика нет.")
            elif ev_dt:
                reason = "открывается_и_живой" if is_alive(ev_dt) else f"неактивен с {fmt_dt(ev_dt)}"
                if is_alive(ev_dt):
                    verified = "да"
                    vtag = f"verified: tg-пост {fmt_d(ev_dt)} (витрина @{ev_ch})"
                last_info = f"Объявление в витрине @{ev_ch} от {fmt_d(ev_dt)}."
            else:
                # other links only
                other = (r.get("other_links") or "") + " " + (r.get("source") or "")
                has_link = bool(re.search(r"https?://", other))
                if not has_link:
                    reason = "нет ссылки для проверки"
                    extra_notes.append("Нет публичного Telegram и нет другой ссылки, по которой можно проверить активность.")
                else:
                    # We do not treat WhatsApp as a checkable open page. VK/maps/source need a page.
                    page = bool(re.search(r"https?://(?:vk\.(?:com|ru|me)|yandex\.ru/maps|2gis\.ru|sadovodbaza\.ru|optmoskva\.ru|sadovodtk\.ru|yugnie-vorota\.ru)", other))
                    if page:
                        reason = "нет ссылки для проверки"
                        extra_notes.append("Есть страница ВК/карт/каталога, но дату последнего поста поставщика в этой проверке подтвердить не удалось (t.me/s/ нет).")
                    else:
                        reason = "нет ссылки для проверки"
                        extra_notes.append("Есть мессенджер или источник-упоминание, но нет открываемого канала с датой постов.")

        # compose notes: keep useful old facts, add verification line
        # strip previous verification headers if re-run
        old = re.sub(r"(?m)^ПРОВЕРКА:.*$", "", notes_old).strip()
        # also remove trailing previous check sentences we add
        old = re.sub(r"\s*ПРОВЕРКА \(03\.12\.2026[^)]*\):.*$", "", old).strip()
        contra_bit = ""
        if pred_contra or "контрафакт" in notes_old.lower():
            pred_contra = True
            if "контрафакт" not in (old.lower() + " " + " ".join(extra_notes).lower()):
                contra_bit = "контрафакт."
        check = f"ПРОВЕРКА ({now_msk()}): verified={'да' if verified=='да' else 'нет'} — {reason}."
        bits = [old, check, (vtag + ".") if vtag else "", last_info, subs_info, " ".join(extra_notes), contra_bit]
        r["notes"] = " ".join(b for b in bits if b).strip()
        r["verified"] = verified
        if pred_contra:
            stats["contra"] += 1
        if verified == "да":
            stats["yes"] += 1
        else:
            stats["no"] += 1
        # reason bucket
        if reason.startswith("неактивен"):
            bump("неактивен")
        elif reason == "не открывается":
            bump("не открывается")
        elif reason == "нет ссылки для проверки":
            bump("нет ссылки для проверки")
        elif reason == "открывается_и_живой":
            bump("открывается_и_живой")
        else:
            bump(reason or "другое")
        mk = r.get("market") or "?"
        stats["markets"][mk] = stats["markets"].get(mk, 0) + 1
        key = "yes_by_market" if verified == "да" else "no_by_market"
        stats[key][mk] = stats[key].get(mk, 0) + 1
        out_rows.append({k: r.get(k, "") for k in FIELDS})

    tmp = CSV_PATH.with_suffix(".csv.tmp")
    with tmp.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        w.writerows(out_rows)
    tmp.replace(CSV_PATH)
    (BASE / "raw" / "verify_stats.json").write_text(json.dumps(stats, ensure_ascii=False, indent=2), encoding="utf-8")
    return stats


if __name__ == "__main__":
    import sys
    mode = sys.argv[1] if len(sys.argv) > 1 else "tg"
    rows = list(csv.DictReader(CSV_PATH.open(encoding="utf-8")))
    if mode == "tg":
        check_all_tg(collect_usernames(rows))
    elif mode == "apply":
        stats = apply_to_csv()
        print(json.dumps(stats, ensure_ascii=False, indent=2))
    else:
        raise SystemExit("usage: verify_suppliers.py [tg|apply]")
