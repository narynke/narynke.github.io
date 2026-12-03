#!/usr/bin/env python3
"""Генератор ДЕМО-данных: data/demo/suppliers.csv, data/demo/products.csv, шаблоны CSV и SVG-заглушки.
Все поставщики, каналы, телефоны и цены ВЫМЫШЛЕНЫ. Запуск: python3 scripts/dev/make_demo.py
"""
import csv, json, os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))


S = {  # id: (название, рынок, павильон, канал, контакты)
 "s01": ("Север-Текстиль", "Садовод", "Корпус 2, линия Б, пав. 214", "demo_sever_textil", "Тел. +7 900 000-01-01 (пример), Telegram @demo_sever_textil"),
 "s02": ("Лайт Трикотаж", "Садовод", "Корпус 5, линия 12, пав. 48", "demo_lite_trikotazh", "Тел. +7 900 000-02-02 (пример), WhatsApp +7 900 000-02-02"),
 "s03": ("Ряд 5 Деним", "ТЯК", "Блок В, ряд 5, пав. 17", "demo_ryad5_denim", "Тел. +7 900 000-03-03 (пример)"),
 "s04": ("Южный Бриз", "Южные ворота", "Сектор 3, павильон 126", "demo_yuzhny_briz", "Тел. +7 900 000-04-04 (пример), Telegram @demo_yuzhny_briz"),
 "s05": ("Урбан Стиль Опт", "ТЯК", "Блок Д, ряд 2, пав. 31", "demo_urban_stil", "Тел. +7 900 000-05-05 (пример)"),
 "s06": ("Грин Лайн Обувь", "Южные ворота", "Сектор 1, павильон 58", "demo_green_line", "Тел. +7 900 000-06-06 (пример), Telegram @demo_green_line"),
 "s07": ("Мода Оптом 24", "Садовод", "Корпус 1, линия А, пав. 7", "demo_moda_opt24", "Тел. +7 900 000-07-07 (пример)"),
}
IMG = {"Куртки и пуховики": "jacket", "Штаны и джоггеры": "pants", "Худи и свитшоты": "hoodie",
       "Футболки": "tshirt", "Джинсы": "jeans", "Обувь": "shoe", "Аксессуары": "acc"}

# (группа, название, категория, мин, макс, поставщик, пост №, жив)
R = [
 ("joggers-fleece-black", "Джоггеры флис чёрные, утеплённые", "Штаны и джоггеры", 1150, 1350, "s01", 118, "да"),
 ("joggers-fleece-black", "Джоггеры флисовые чёрные на манжете", "Штаны и джоггеры", 1290, 1490, "s02", 204, "не проверено"),
 ("joggers-fleece-black", "Джогеры флис чёрные (оптом от 10 шт.)", "Штаны и джоггеры", 1090, 1250, "s04", 77, "да"),
 ("joggers-fleece-black", "Джоггеры чёрные флис, лимитированная вышивка", "Штаны и джоггеры", 1450, 1690, "s05", 59, "не проверено"),
 ("puffer-crop-women", "Пуховик женский кроп, айвори", "Куртки и пуховики", 2400, 2800, "s07", 311, "не проверено"),
 ("puffer-crop-women", "Пуховик кроп женский (чёрный, айвори, беж)", "Куртки и пуховики", 2150, 2600, "s01", 142, "да"),
 ("puffer-crop-women", "Пуховик-кроп женский глянцевый", "Куртки и пуховики", 2790, 3200, "s05", 63, "нет"),
 ("hoodie-oversize-basic", "Худи оверсайз базовое, футер с начёсом", "Худи и свитшоты", 1380, 1590, "s02", 215, "не проверено"),
 ("hoodie-oversize-basic", "Худи оверсайз, 3-нитка с начёсом", "Худи и свитшоты", 1250, 1450, "s04", 81, "не проверено"),
 ("hoodie-oversize-basic", "Худи оверсайз однотонное", "Худи и свитшоты", 1520, 1700, "s07", 322, "не проверено"),
 ("jeans-wide-straight", "Джинсы широкие прямые, голубые", "Джинсы", 1350, 1700, "s03", 96, "да"),
 ("jeans-wide-straight", "Джинсы wide leg унисекс", "Джинсы", 1480, 1800, "s05", 71, "не проверено"),
 ("sneakers-white-platform", "Кроссовки белые на платформе", "Обувь", 1900, 2300, "s06", 140, "не проверено"),
 ("sneakers-white-platform", "Кеды-кроссовки белые, платформа 4 см", "Обувь", 2100, 2450, "s04", 88, "нет"),
 ("tshirt-oversize-cotton", "Футболка оверсайз, хлопок 100%", "Футболки", 330, 420, "s02", 230, "не проверено"),
 ("tshirt-oversize-cotton", "Футболка оверсайз хлопок, 12 цветов", "Футболки", 380, 470, "s07", 335, "не проверено"),
 ("windbreaker-light", "Ветровка лёгкая демисезонная", "Куртки и пуховики", 1700, 2000, "s03", None, "не проверено"),
 ("beanie-knit", "Шапка бини вязаная", "Аксессуары", 160, 220, "s06", 150, "не проверено"),
 ("shopper-bag-canvas", "Сумка-шопер плотная, без бренда", "Аксессуары", 190, 260, "s04", 90, "не проверено"),
]

SUP_EXTRA = {  # категория, прочие ссылки, источник, verified, заметки
 "s01": ("Куртки и пуховики; Штаны и джоггеры", "https://example.com/sever-textil https://wa.me/79000000101", "демо", "да", "Пример: работает от 10 шт., отшив под заказ от 100 шт."),
 "s02": ("Худи и свитшоты; Футболки; Штаны и джоггеры", "https://vk.com/demo_lite", "демо", "да", "Пример: трикотаж, склад в Москве."),
 "s03": ("Джинсы; Куртки и пуховики", "", "демо", "нет", "Пример: проверка не проводилась."),
 "s04": ("Худи и свитшоты; Штаны и джоггеры; Аксессуары", "https://example.com/yuzhny-briz", "демо", "да", "Пример: отправка в регионы ТК."),
 "s05": ("Куртки и пуховики; Джинсы; Штаны и джоггеры", "", "демо", "", "Пример."),
 "s06": ("Обувь; Аксессуары", "https://wa.me/79000000606", "демо", "нет", "Пример: канал ведёт менеджер, отвечает до 18:00."),
 "s07": ("Куртки и пуховики; Худи и свитшоты; Футболки", "https://example.com/moda24 https://instagram.com/demo_moda_opt24", "демо", "да", "Пример."),
 "s08": ("Аксессуары", "", "демо", "", "Пример: поставщик без товаров на сайте (показывается только в разделе «Поставщики»)."),
}
S["s08"] = ("Тихий Ряд Сумки", "ТЯК", "Блок А, ряд 9, пав. 4", "demo_tihiy_ryad", "Тел. +7 900 000-08-08 (пример)")

rows = []
for g, title, cat, pmin, pmax, sid, post, alive in R:
    rows.append({
        "product_group": g, "title": title, "category": cat, "price_min": pmin, "price_max": pmax,
        "photo_url": f"assets/img/demo-{IMG[cat]}.svg", "supplier_id": sid,
        "tg_post": f"t.me/{S[sid][3]}/{post}" if post else "", "post_alive": alive,
        "post_checked_at": "", "is_demo": "да",
    })
rows[-1]["photo_url"] = ""   # одна строка без фото — проверка заглушки

P_COLS = ["product_group", "title", "category", "price_min", "price_max", "photo_url", "supplier_id",
          "tg_post", "post_alive", "post_checked_at", "is_demo"]
S_COLS = ["supplier_id", "supplier_name", "market", "pavilion", "category", "tg_channel", "other_links",
          "source", "verified", "notes", "contacts", "is_demo"]
os.makedirs(os.path.join(ROOT, "data/demo"), exist_ok=True)
with open(os.path.join(ROOT, "data/demo/products.csv"), "w", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, fieldnames=P_COLS); w.writeheader(); w.writerows(rows)
with open(os.path.join(ROOT, "data/demo/suppliers.csv"), "w", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, fieldnames=S_COLS); w.writeheader()
    for sid, (name, market, pav, ch, contacts) in S.items():
        cat, links, src, ver, notes = SUP_EXTRA[sid]
        w.writerow({"supplier_id": sid, "supplier_name": name, "market": market, "pavilion": pav, "category": cat,
                    "tg_channel": f"t.me/{ch}", "other_links": links, "source": src, "verified": ver,
                    "notes": notes, "contacts": contacts, "is_demo": "да"})
with open(os.path.join(ROOT, "data/template_products.csv"), "w", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, fieldnames=P_COLS); w.writeheader()
    w.writerow({"product_group": "joggers-fleece-black", "title": "Джоггеры флис чёрные", "category": "Штаны и джоггеры",
      "price_min": 1150, "price_max": 1350, "photo_url": "https://example.com/photo.jpg", "supplier_id": "your_channel",
      "tg_post": "t.me/your_channel/123", "post_alive": "не проверено", "post_checked_at": "", "is_demo": ""})
with open(os.path.join(ROOT, "data/template_suppliers.csv"), "w", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, fieldnames=S_COLS); w.writeheader()
    w.writerow({"supplier_id": "", "supplier_name": "Название поставщика", "market": "Садовод",
      "pavilion": "Корпус 2, линия Б, пав. 214", "category": "Штаны и джоггеры; Худи", "tg_channel": "t.me/your_channel",
      "other_links": "https://wa.me/79000000000 https://vk.com/your_page", "source": "где нашли поставщика",
      "verified": "да", "notes": "любые заметки", "contacts": "+7 900 000-00-00", "is_demo": ""})

# ---------- SVG-заглушки ----------
ICON = {
 "jacket": '<path d="M150 120 L200 100 L250 120 L300 150 L285 230 L255 215 L255 320 L145 320 L145 215 L115 230 L100 150 Z"/><path d="M200 100 V320"/>',
 "pants": '<path d="M140 100 H260 L275 320 H215 L200 190 L185 320 H125 Z"/><path d="M140 130 H260"/>',
 "hoodie": '<path d="M150 125 L120 150 L90 250 L120 262 L145 205 V320 H255 V205 L280 262 L310 250 L280 150 L250 125 Q200 190 150 125 Z"/><path d="M175 190 V230 M225 190 V230"/>',
 "tshirt": '<path d="M150 110 Q200 150 250 110 L315 140 L290 200 L255 185 V320 H145 V185 L110 200 L85 140 Z"/>',
 "jeans": '<path d="M140 100 H260 L275 320 H215 L200 190 L185 320 H125 Z"/><path d="M140 130 H260 M200 130 V190 M155 150 Q165 170 160 185"/>',
 "shoe": '<path d="M80 250 Q90 190 130 180 L160 215 Q220 215 250 190 L310 215 Q330 235 322 262 H80 Z"/><path d="M80 275 H322"/><path d="M165 220 L180 195 M190 222 L205 198"/>',
 "acc": '<path d="M130 150 Q130 100 200 100 Q270 100 270 150 V190 H130 Z"/><path d="M125 190 H275 V225 H125 Z"/><path d="M200 100 V80"/>',
}
HUE = {"jacket": 205, "pants": 265, "hoodie": 330, "tshirt": 25, "jeans": 220, "shoe": 150, "acc": 45}
for k, d in ICON.items():
    h = HUE[k]
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" role="img" aria-label="Заглушка фото">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl({h},45%,24%)"/><stop offset="1" stop-color="hsl({(h+40)%360},50%,12%)"/></linearGradient></defs>
<rect width="400" height="400" fill="url(#g)"/>
<g fill="hsla({h},80%,80%,.12)" stroke="hsl({h},80%,85%)" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">{d}</g>
<text x="200" y="370" text-anchor="middle" font-family="system-ui,sans-serif" font-size="22" letter-spacing="4" fill="hsla({h},60%,90%,.55)">ПРИМЕР</text>
</svg>
'''
    with open(os.path.join(ROOT, f"assets/img/demo-{k}.svg"), "w", encoding="utf-8") as f:
        f.write(svg)
print("ok:", len(rows), "строк,", len({r['supplier_id'] for r in rows}), "поставщиков")
