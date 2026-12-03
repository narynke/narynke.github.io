#!/usr/bin/env python3
"""Синтетический набор для проверки производительности (НЕ для продакшена).
Использование: python3 scripts/dev/make_synthetic.py <папка> [товаров=6000] [поставщиков=800]
Пишет <папка>/suppliers.csv и <папка>/products.csv (формат data/template_*.csv). Данные случайные и вымышленные."""
import csv, os, random, sys
out = sys.argv[1]; NP = int(sys.argv[2]) if len(sys.argv) > 2 else 6000; NS = int(sys.argv[3]) if len(sys.argv) > 3 else 800
random.seed(42); os.makedirs(out, exist_ok=True)
MK = ["Садовод", "ТЯК", "Южные ворота"]
CATS = {
 "Штаны и джоггеры": (["Джоггеры", "Брюки", "Штаны карго", "Леггинсы", "Спортивные штаны"], ["флис", "хлопок", "утеплённые", "на манжете", "оверсайз", "чёрные", "серые", "базовые"], (450, 2200), "pants"),
 "Куртки и пуховики": (["Пуховик", "Куртка", "Ветровка", "Парка", "Жилет"], ["женский кроп", "мужской", "зимний", "демисезонный", "стёганый", "с капюшоном", "оверсайз"], (1200, 6500), "jacket"),
 "Худи и свитшоты": (["Худи", "Свитшот", "Толстовка", "Кофта на молнии"], ["оверсайз", "с начёсом", "базовое", "унисекс", "футер 3-нитка", "с принтом"], (700, 2600), "hoodie"),
 "Футболки": (["Футболка", "Поло", "Майка", "Лонгслив"], ["оверсайз", "хлопок 100%", "базовая", "с принтом", "белая", "чёрная"], (180, 900), "tshirt"),
 "Джинсы": (["Джинсы", "Джинсовая куртка", "Джинсовые шорты"], ["широкие", "прямые", "скинни", "mom", "утеплённые", "голубые"], (800, 2800), "jeans"),
 "Обувь": (["Кроссовки", "Ботинки", "Кеды", "Сапоги", "Тапочки"], ["белые", "на платформе", "зимние", "спортивные", "кожаные", "женские", "мужские"], (700, 5200), "shoe"),
 "Аксессуары": (["Шапка", "Сумка", "Шарф", "Перчатки", "Ремень", "Рюкзак"], ["вязаная", "без бренда", "зимние", "кожзам", "унисекс", "шоппер"], (90, 1500), "acc"),
}
cats = list(CATS)
with open(os.path.join(out, "suppliers.csv"), "w", encoding="utf-8", newline="") as f:
    w = csv.writer(f); w.writerow(["supplier_id", "supplier_name", "market", "pavilion", "category", "tg_channel", "other_links", "source", "verified", "notes", "contacts", "is_demo"])
    for i in range(NS):
        mk = random.choice(MK)
        cs = "; ".join(random.sample(cats, random.randint(1, 3)))
        w.writerow([f"syn{i:04d}", f"Синтетический поставщик {i:04d}", mk if random.random() > .1 else f"{mk} / {random.choice(MK)}", f"Ряд {random.randint(1,30)}, пав. {random.randint(1,300)}", cs,
                    f"t.me/syn_supplier_{i:04d}", "https://example.com/s%d; @syn_contact_%d" % (i, i), "synthetic", "да", "синтетика для замера скорости", "+7 900 000-%02d-%02d" % (i % 100, (i // 100) % 100), ""])
groups = {}
with open(os.path.join(out, "products.csv"), "w", encoding="utf-8", newline="") as f:
    w = csv.writer(f); w.writerow(["product_group", "title", "category", "price_min", "price_max", "photo_url", "supplier_id", "tg_post", "post_alive", "post_checked_at", "is_demo"])
    seen = set()
    n = 0
    while n < NP:
        cat = random.choice(cats); nouns, adjs, (lo, hi), img = CATS[cat]
        noun = random.choice(nouns); a1, a2 = random.sample(adjs, 2)
        gkey = f"{img}-{noun}-" + "-".join(sorted([a1, a2])).lower().replace(" ", "-")
        sid = random.randrange(NS)
        title = f"{noun} {a1}" + (f", {a2}" if random.random() > .4 else "")
        key = (sid, gkey, title)
        if key in seen: continue
        seen.add(key)
        base = random.randint(lo, hi); pmin = base; pmax = int(base * random.uniform(1.0, 1.25))
        post = random.randint(10, 900)
        w.writerow([gkey, title, cat, pmin, pmax, f"assets/img/demo-{img}.svg", f"syn{sid:04d}", f"t.me/syn_supplier_{sid:04d}/{post}", random.choice(["да", "нет", "не проверено", "не проверено"]), "", ""])
        n += 1
print("suppliers", NS, "products", NP)
