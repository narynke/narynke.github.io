#!/usr/bin/env node
/* collect_products.js — запускает источник товаров и кладёт результат в data/auto/products_<источник>.csv.
 * Эти файлы сборка (scripts/build_catalog.js) подхватывает автоматически.
 *   node scripts/collect_products.js --source telegram_preview
 * Сейчас единственный источник — заглушка telegram_preview: она не реализована и завершится ошибкой, ничего не запрашивая. */
'use strict';
const fs = require('fs');
const path = require('path');
const Core = require('../js/core.js');
const sources = require('./sources/index.js');
const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const name = args[args.indexOf('--source') + 1];
if (!name || !sources[name]) { console.error('Укажите --source <имя>. Доступны: ' + Object.keys(sources).join(', ')); process.exit(2); }

(async () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/catalog.json'), 'utf8'));
  const rows = await sources[name].fetchProducts({ suppliers: catalog.suppliers, log: console.log });
  const cols = ['product_group', 'title', 'category', 'price_min', 'price_max', 'photo_url', 'supplier_id', 'tg_post', 'post_alive', 'post_checked_at', 'is_demo'];
  const q = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
  const out = path.join(ROOT, `data/auto/products_${name}.csv`);
  fs.writeFileSync(out, [cols.join(',')].concat(rows.map((r) => cols.map((c) => q(r[c])).join(','))).join('\n') + '\n');
  console.log(`Записано ${rows.length} строк: ${path.relative(process.cwd(), out)}. Дальше: node scripts/build_catalog.js`);
})().catch((e) => { console.error(e.message); process.exit(1); });
