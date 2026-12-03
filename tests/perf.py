#!/usr/bin/env python3
"""Замер производительности на большом (синтетическом) каталоге при замедлении CPU.
Запуск: python3 tests/perf.py http://localhost:8766/ [замедление=4] [повторов=3]
(поднимите http.server на копии сайта с большим data/catalog.json — см. README, раздел «Проверка производительности»)."""
import sys, json, statistics, time
from playwright.sync_api import sync_playwright
url = sys.argv[1]; rate = float(sys.argv[2]) if len(sys.argv) > 2 else 4; reps = int(sys.argv[3]) if len(sys.argv) > 3 else 3
EXEC = "/usr/bin/google-chrome"
QUERIES = ["джогеры", "пуховик кроп", "кросовки белые", "худи оверсайз с начесом", "шапка"]

TYPE_JS = """async (q) => {
  const inp = document.getElementById('q'); const perf = window.__perf; const n0 = perf.searches.length;
  const t0 = performance.now(); inp.value = q; inp.dispatchEvent(new Event('input', {bubbles: true}));
  while (!(perf.searches.length > n0 && perf.searches[perf.searches.length-1].q === q.trim())) await new Promise(r => setTimeout(r, 5));
  const last = perf.searches[perf.searches.length-1];
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  return { total: Math.round(performance.now() - t0), queryMs: last.queryMs, renderMs: last.ms, results: last.results };
}"""
SCROLL_JS = """async () => {
  const list = document.getElementById('list'); const res = []; 
  for (let i = 0; i < 5; i++) {
    const n0 = list.children.length; const t0 = performance.now();
    window.scrollTo(0, document.body.scrollHeight);
    while (list.children.length === n0 && performance.now() - t0 < 3000) await new Promise(r => setTimeout(r, 5));
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    res.push({ added: list.children.length - n0, ms: Math.round(performance.now() - t0) });
  }
  return { chunks: res, listItems: list.children.length, domNodes: document.getElementsByTagName('*').length };
}"""

def run(rate):
    loads = []; out = {}
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=EXEC, args=["--no-sandbox"])
        for i in range(reps):
            ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
            pg = ctx.new_page(); logs = []
            pg.on("console", lambda m: logs.append(m.text) if m.type == "error" else None)
            pg.on("pageerror", lambda e: logs.append(str(e)))
            cdp = ctx.new_cdp_session(pg); cdp.send("Emulation.setCPUThrottlingRate", {"rate": rate})
            t0 = time.time(); pg.goto(url); pg.wait_for_selector("html[data-ready='1']", timeout=120000)
            wall = round((time.time() - t0) * 1000)
            marks = pg.evaluate("window.__perf.marks")
            nav = pg.evaluate("(() => { const n = performance.getEntriesByType('navigation')[0]; return {domContentLoaded: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd)}; })()")
            lcp = pg.evaluate("new Promise(r => { let v = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) v = e.startTime; }).observe({type:'largest-contentful-paint', buffered:true}); setTimeout(() => r(Math.round(v)), 100); })")
            loads.append({"wall_ms": wall, "marks": marks, "nav": nav, "lcp_ms": lcp, "console_errors": logs})
            if i == 0:
                out["search"] = [pg.evaluate(TYPE_JS, q) for q in QUERIES]
                pg.evaluate("window.scrollTo(0,0)")
                pg.evaluate(TYPE_JS, "")      # сброс поиска
                out["scroll"] = pg.evaluate(SCROLL_JS)
                try: out["js_heap_mb"] = round(pg.evaluate("performance.memory.usedJSHeapSize") / 1048576, 1)
                except Exception: pass
                out["fuse_source"] = pg.evaluate("window.__perf.fuseSource")
                out["products"] = pg.evaluate("Data.offers.length"); out["suppliers"] = pg.evaluate("Data.suppliers.length")
            ctx.close()
        b.close()
    med = lambda k: statistics.median([l["marks"][k] for l in loads if k in l["marks"]])
    out["cpu_throttle"] = rate
    out["load"] = {"first_render_ms_median": med("first-render"), "data_ready_ms_median": med("data-ready"), "index_built_ms_median": med("index-built"),
                   "json_parsed_ms_median": med("json-parsed"), "lcp_ms_median": statistics.median([l["lcp_ms"] for l in loads]),
                   "wall_ms_all": [l["wall_ms"] for l in loads], "console_errors": sum(len(l["console_errors"]) for l in loads)}
    return out
print(json.dumps(run(rate), ensure_ascii=False, indent=2))
