#!/usr/bin/env node
/* build_catalog.js — собирает data/catalog.json для сайта из CSV и пишет отчёт об ошибках импорта.
 * Без зависимостей (Node 18+). Пример:
 *   node scripts/build_catalog.js --demo
 *   node scripts/build_catalog.js --suppliers "https://docs.google.com/spreadsheets/d/e/XXX/pub?gid=0&single=true&output=csv" \
 *                                 --products  "https://docs.google.com/spreadsheets/d/e/XXX/pub?gid=111&single=true&output=csv"
 * Подробности: README.md, раздел «Сборка каталога». */
'use strict';
const fs = require('fs');
const path = require('path');
const Core = require('../js/core.js');
const CFG = require('../js/config.js');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
function opt(name, multi) {
  const vals = [];
  for (let i = 0; i < args.length; i++) if (args[i] === name && args[i + 1] !== undefined) vals.push(args[++i]);
  return multi ? vals : vals[0];
}
const flag = (n) => args.includes(n);
if (flag('--help') || flag('-h')) {
  console.log(`Использование: node scripts/build_catalog.js [опции]
  --suppliers <файл|URL>   CSV поставщиков (можно несколько раз). По умолчанию data/suppliers.csv, если файл есть
  --products  <файл|URL>   CSV товаров (можно несколько раз). По умолчанию data/products.csv, если файл есть
  --demo                   добавить демо-данные из data/demo/ (помечаются «пример»)
  --hidden <файл>          ручной список скрытых (по умолчанию data/hidden_suppliers.csv)
  --out <файл>             куда писать каталог (по умолчанию data/catalog.json)
  --report-dir <папка>     куда писать import_report.csv/.md (по умолчанию data)
  --strict                 код выхода 1, если есть ошибки (не предупреждения)
Входные файлы НЕ изменяются.`);
  process.exit(0);
}

async function readSource(src) {
  if (/^https?:\/\//i.test(src)) {
    const url = Core.toCsvUrl(src);
    const res = await fetch(url, { headers: { 'User-Agent': 'supplier-aggregator-build/1.0' }, redirect: 'follow' });
    if (!res.ok) throw new Error(`HTTP ${res.status} для ${url}`);
    return { text: await res.text(), label: url.replace(/(\/d\/e\/)[^/]+/, '$1…') };
  }
  const p = path.resolve(process.cwd(), src);
  return { text: fs.readFileSync(p, 'utf8'), label: path.relative(ROOT, p) };
}
async function load(srcs, demo) {
  const out = [];
  for (const s of srcs) {
    try {
      const { text, label } = await readSource(s);
      const parsed = Core.parseCSV(text);
      parsed.demo = demo; parsed.label = label;
      out.push(parsed);
      console.log(`  ✓ ${label}: ${parsed.records.length} строк (разделитель ${JSON.stringify(parsed.delimiter)})`);
    } catch (e) { console.error(`  ✗ не удалось прочитать ${s}: ${e.message}`); process.exitCode = 2; }
  }
  return out;
}
const exists = (p) => fs.existsSync(path.join(ROOT, p));

(async () => {
  let sFiles = opt('--suppliers', true), pFiles = opt('--products', true);
  if (!sFiles.length && exists('data/suppliers.csv')) sFiles = [path.join(ROOT, 'data/suppliers.csv')];
  if (!pFiles.length && exists('data/products.csv')) pFiles = [path.join(ROOT, 'data/products.csv')];
  // Строки от автосборщиков (scripts/collect_products.js) лежат в data/auto/ и подхватываются автоматически
  if (!opt('--products', true).length && exists('data/auto')) fs.readdirSync(path.join(ROOT, 'data/auto')).filter((f) => /^products_.*\.csv$/.test(f)).forEach((f) => pFiles.push(path.join(ROOT, 'data/auto', f)));
  console.log('Чтение данных:');
  const suppliers = await load(sFiles, false), products = await load(pFiles, false);
  if (flag('--demo')) {
    suppliers.push(...await load([path.join(ROOT, 'data/demo/suppliers.csv')], true));
    products.push(...await load([path.join(ROOT, 'data/demo/products.csv')], true));
  }
  if (!suppliers.length && !products.length) { console.error('Нет входных данных. Укажите --suppliers/--products или --demo.'); process.exit(2); }
  if (process.exitCode === 2) { console.error('Остановлено: часть источников не прочиталась (каталог не перезаписан).'); process.exit(2); }

  // Результаты проверки постов (scripts/check_posts.js) подмешиваем, если у товара статус не задан.
  let statusMap = {};
  if (exists('data/post_status.csv')) {
    Core.parseCSV(fs.readFileSync(path.join(ROOT, 'data/post_status.csv'), 'utf8')).records.forEach((r) => {
      const pp = Core.parseTgPost(r.tg_post); if (pp) statusMap[pp.key] = { alive: Core.normAlive(r.post_alive), checked: r.post_checked_at || '' };
    });
    console.log(`  ✓ data/post_status.csv: ${Object.keys(statusMap).length} статусов постов`);
  }

  // Ручной список скрытых поставщиков (data/hidden_suppliers.csv). Путь можно переопределить: --hidden <файл>
  let hidden = [];
  const hiddenPath = opt('--hidden') || path.join(ROOT, CFG.HIDDEN_CSV);
  if (fs.existsSync(hiddenPath)) {
    hidden = Core.parseCSV(fs.readFileSync(hiddenPath, 'utf8')).records;
    console.log(`  ✓ ${path.relative(ROOT, hiddenPath)}: ${hidden.length} записей (скрыть вручную)`);
  }
  const { catalog, issues, stats } = Core.buildCatalog({ suppliers, products, statusMap, hidden,
    options: { aliases: CFG.MARKET_ALIASES, unverifiedReason: CFG.UNVERIFIED_HIDDEN_REASON, contraReason: CFG.CONTRA_HIDDEN_REASON } });
  const byCode = {};
  issues.forEach((i) => { const k = `${i.level}:${i.table}:${i.code}`; byCode[k] = (byCode[k] || 0) + 1; });
  const top = issues.filter((i) => i.level === 'error').slice(0, 60).concat(issues.filter((i) => i.level === 'warning').slice(0, 40));
  catalog.import = { errors: stats.errors, warnings: stats.warnings, hidden: stats.hiddenByReason, byCode, issues: top };

  const outPath = path.resolve(process.cwd(), opt('--out') || path.join(ROOT, 'data/catalog.json'));
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(catalog));

  const repDir = path.resolve(process.cwd(), opt('--report-dir') || path.join(ROOT, 'data'));
  fs.mkdirSync(repDir, { recursive: true });
  const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const cols = ['level', 'table', 'row', 'key', 'field', 'code', 'message', 'value'];
  fs.writeFileSync(path.join(repDir, 'import_report.csv'), '\uFEFF' + [cols.join(',')].concat(issues.map((i) => cols.map((c) => q(i[c])).join(','))).join('\n') + '\n');

  const md = [];
  md.push('# Отчёт об импорте', '', `Собрано: ${catalog.generated_at}`, '');
  md.push('## Итого', '', `- Поставщиков импортировано (реальных, без демо): **${stats.importedSuppliers}**`);
  md.push(`- Карточек точек на витрине: **${stats.suppliers}**; скрыто карточек: **${stats.hiddenSuppliers}** (строк в скрытых карточках: ${stats.hiddenRows || stats.hiddenSuppliers})`);
  Object.keys(stats.hiddenByReason).forEach((k) => md.push(`  - скрыто по причине «${k}»: ${stats.hiddenByReason[k]}`));
  md.push(`- Полезных каналов рынка (без павильона, не в списке поставщиков): **${stats.guides || 0}**`);
  md.push(`- Поставщиков в каталоге всего (вместе с демо-владельцами демо-товаров): **${stats.suppliers}**; без товаров: ${stats.suppliersWithoutProducts}`);
  md.push(`- Товаров в каталоге: **${stats.products}** (из ${stats.inputProducts} строк)`);
  md.push(`- Ошибок (строка пропущена): **${stats.errors}**; предупреждений (строка принята, поле поправлено): **${stats.warnings}**; информационных записей: ${stats.infos}`);
  if (stats.legacy) md.push('- Режим одной таблицы: поставщики собраны из строк товаров');
  md.push('', '## Источники', '');
  suppliers.concat(products).forEach((t) => md.push(`- ${t.demo ? '(демо) ' : ''}${t.label}: ${t.records.length} строк`));
  md.push('', '## Рынки (видимые реальные поставщики; один поставщик может быть на нескольких рынках)', '', '| Рынок | Поставщиков |', '|---|---|');
  Object.keys(stats.marketCounts).sort((a, b) => stats.marketCounts[b] - stats.marketCounts[a]).forEach((m) => md.push(`| ${m} | ${stats.marketCounts[m]} |`));
  const um = Object.keys(stats.unknownMarkets);
  md.push('', '### Неизвестные варианты названий рынков (нет в MARKET_ALIASES в js/config.js)', '');
  md.push(um.length ? um.map((v) => `- «${v}» — ${stats.unknownMarkets[v]} раз`).join('\n') : 'Нет — все названия распознаны.');
  const vo = Object.keys(stats.verifiedOther);
  md.push('', '### Значения verified', '');
  md.push(vo.length ? 'Кроме «да»/«нет» встретились (обработаны как «нет» → скрыты «' + CFG.UNVERIFIED_HIDDEN_REASON + '»):\n' + vo.map((v) => `- «${v}» — ${stats.verifiedOther[v]}`).join('\n') : 'Других значений, кроме «да»/«нет», нет. Пустое значение считается «нет».');
    const ky = stats.kindYes || {}, kv = stats.kindVisible || {}, pl = stats.place || {};
  md.push('', '## Типы проверки (среди verified=да, до склейки)', '');
  md.push('Главный признак — новые пометки `verified: tg-пост <дата> (канал точки|витрина @канал)` и `verified: каталог <дата>`. Старые фразы («Последний пост в превью», «Карточка sadovodbazar.ru…») — запасное правило, только если новой пометки нет. «открывается_и_живой» стоит у всех проверенных и тип не отличает.');
  md.push('', '| Тип | Признак в notes | Среди verified=да (строки) | На витрине (карточки после склейки и скрытия) |');
  md.push('|---|---|---:|---:|');
  md.push('| Активен в Telegram | verified: tg-пост … (канал точки) | ' + (ky.telegram || 0) + ' | ' + (kv.telegram || 0) + ' |');
  md.push('| Из каталога рынка | verified: каталог … | ' + (ky.catalog || 0) + ' | ' + (kv.catalog || 0) + ' |');
  md.push('| Найден в общей витрине | verified: tg-пост … (витрина @канал) | ' + (ky.showcase || 0) + ' | ' + (kv.showcase || 0) + ' |');
  md.push('| Не определён | нет новой пометки и нет запасной фразы | ' + (ky.unknown || 0) + ' | ' + (kv.unknown || 0) + ' |');
  const unk = stats.unknownKind || [], conf = stats.kindConflicts || [];
  md.push('', 'Строк, где тип не определился: **' + unk.length + '**.');
  if (unk.length) unk.slice(0, 50).forEach((r) => md.push('- ' + r.name + ' (' + r.id + ')' + (r.pavilion ? ', ' + r.pavilion : '')));
  md.push('', 'Строк с противоречащими пометками типа: **' + conf.length + '**.');
  if (conf.length) conf.forEach((r) => md.push('- ' + r.name + ' (' + r.id + '): ' + (r.kinds || []).join(' + ')));
  md.push('', 'Ожидание Координатора по строкам verified=да: telegram ≈ 265, showcase ≈ 302, catalog ≈ 529. На витрине цифры другие: склейка берёт лучший тип группы, контрафакт и полезные каналы уходят из списка поставщиков.');

  md.push('', '## Место и канал', '');
  md.push('Фразы (без учёта регистра):');
  md.push('- «место уточняйте»: **источники расходятся** (адрес в описании канала не совпал с CSV, павильон не меняли).');
  md.push('- «канал может быть другой точки»: **Указанный Telegram, похоже, принадлежит другой точке**. Отдельная пометка, серьёзнее расхождения адреса.');
  md.push('', '| Флаг | Во всём CSV | Среди verified=да | На витрине |');
  md.push('|---|---:|---:|---:|');
  md.push('| Место уточняйте | ' + (pl.divergeAll || 0) + ' | ' + (pl.divergeYes || 0) + ' | ' + (pl.divergeVisible || 0) + ' |');
  md.push('| Канал может быть другой точки | ' + (pl.otherAll || 0) + ' | ' + (pl.otherYes || 0) + ' | ' + (pl.otherVisible || 0) + ' |');

  const nm = stats.noMerge || {};
  md.push('', '## Не склеивать по павильону', '');
  md.push('Запись не участвует в склейке market+pavilion и становится отдельной карточкой со своим id и плашкой «место уточняйте», если в notes есть «не склеивать по павильону» **или** адрес грубый: в pavilion есть «не указан» / «не уточнён», либо указаны только корпус или линия без номера места. Пустой pavilion по-прежнему уходит в «Полезные каналы рынка», а не в карточки поставщиков. Точные места вроде «Линия 27 · пав. 10» или «2В-104» склеиваются как раньше.');
  md.push('', '- Всего исключено из склейки (есть павильон): **' + (nm.all || 0) + '**, на витрине: **' + (nm.visible || 0) + '**');
  md.push('- Из них по пометке в notes: **' + (nm.notes || 0) + '**');
  md.push('- Сверх пометок (новое правило по тексту pavilion): **' + (nm.extra || 0) + '**');
  md.push('- Групп склейки, разобранных новым правилом: **' + (nm.groupsBroken || 0) + '**');

  const mg = stats.merge || {};
  md.push('', '## Склейка точек (рынок + павильон)', '');
  md.push('Записи с одним нормализованным рынком и павильоном склеиваются в одну карточку, кроме помеченных «не склеивать по павильону». Тип проверки — лучший в группе (telegram, затем catalog, затем showcase). Если хотя бы одна строка группы контрафактная или в ручном списке скрытых — скрывается вся точка.');
  md.push('', '- Групп (2+ строк на одно место): **' + (mg.mergeGroups || 0) + '**');
  md.push('- Строк в этих группах: **' + (mg.mergeRows || 0) + '**');
  md.push('- Итоговых склеенных карточек: **' + (mg.mergeCards || 0) + '**');
  if ((mg.examples || []).length) {
    md.push('', 'Примеры:', '');
    mg.examples.forEach((e) => {
      md.push('- `' + e.id + '` — ' + (e.markets || []).join('/') + ', ' + e.pavilion + ': ' + (e.names || []).join(', ') +
        ' (' + e.rows + ' строк, тип ' + (e.kind || '—') + (e.contra ? ', скрыта как контрафакт' : '') + ')');
    });
  }

  const contra = stats.contraFound || [];
  md.push('', '## Контрафакт в notes', '');
  md.push('Найдено **карточек** с корнем «контрафакт» в notes хотя бы одной строки группы: **' + contra.length + '**. Вся точка скрыта, даже при verified=да у части строк.');
  if (contra.length) {
    md.push('', '| Поставщик | канал | Причина в отчёте скрытия | Ещё и в ручном списке |', '|---|---|---|---|');
    contra.forEach((h) => md.push('| ' + String(h.name).replace(/\|/g, '/') + ' | ' + (h.channel || '') + ' | ' + h.reason + ' | ' + (h.manual ? 'да' : 'нет') + ' |'));
  }

  md.push('', '## Скрытые поставщики', '', '| Поставщик | id | Причина | Способ |', '|---|---|---|---|');
  stats.hiddenList.forEach((h) => {
    const how = h.manual ? 'ручной список' : (h.contra ? 'контрафакт в notes' : 'verified');
    md.push('| ' + h.name.replace(/\|/g, '/') + ' | ' + h.id + ' | ' + h.reason + ' | ' + how + ' |');
  });
  md.push('', '## Сводка по типам проблем'
, '', '| Уровень | Таблица | Код | Кол-во |', '|---|---|---|---|');
  Object.keys(byCode).sort().forEach((k) => { const [l, t, c] = k.split(':'); md.push(`| ${l} | ${t} | ${c} | ${byCode[k]} |`); });
  const section = (title, lvl) => {
    const list = issues.filter((i) => i.level === lvl);
    md.push('', `## ${title} (${list.length})`, '');
    if (!list.length) { md.push('Нет.'); return; }
    md.push('| Таблица | Строка | Ключ | Поле | Код | Сообщение | Значение |', '|---|---|---|---|---|---|---|');
    list.slice(0, 200).forEach((i) => md.push(`| ${i.table} | ${i.row} | ${String(i.key).replace(/\|/g, '/')} | ${i.field} | ${i.code} | ${i.message.replace(/\|/g, '/')} | ${String(i.value).replace(/\|/g, '/').replace(/\n/g, ' ')} |`));
    if (list.length > 200) md.push('', `…и ещё ${list.length - 200}. Полный список — import_report.csv.`);
  };
  section('Ошибки', 'error'); section('Предупреждения', 'warning');
  md.push('', 'Номер строки — номер в исходном файле (строка 1 — заголовок).');
  fs.writeFileSync(path.join(repDir, 'import_report.md'), md.join('\n') + '\n');

  const kb = (fs.statSync(outPath).size / 1024).toFixed(0);
  console.log(`\nГотово: ${path.relative(process.cwd(), outPath)} (${kb} КБ): поставщиков ${stats.suppliers}, товаров ${stats.products}`);
  console.log(`Поставщиков (строк): ${stats.importedSuppliers}, карточек на витрине: ${stats.suppliers}, скрыто карточек: ${stats.hiddenSuppliers} ${JSON.stringify(stats.hiddenByReason)}, полезных каналов: ${stats.guides || 0}`);
  if (stats.merge) console.log(`Склейка: групп ${stats.merge.mergeGroups}, строк ${stats.merge.mergeRows}, карточек ${stats.merge.mergeCards}, не склеивать: ${ (stats.noMerge||{}).all||0 } (notes ${(stats.noMerge||{}).notes||0}, сверх ${ (stats.noMerge||{}).extra||0 }, разобрано групп ${(stats.noMerge||{}).groupsBroken||0}, на витрине ${(stats.noMerge||{}).visible||0})`);
  console.log(`Типы (строки да): tg ${ (stats.kindYes||{}).telegram||0 }, catalog ${(stats.kindYes||{}).catalog||0}, showcase ${(stats.kindYes||{}).showcase||0}, unknown ${(stats.kindYes||{}).unknown||0}`);
  console.log(`Типы (витрина): tg ${ (stats.kindVisible||{}).telegram||0 }, catalog ${(stats.kindVisible||{}).catalog||0}, showcase ${(stats.kindVisible||{}).showcase||0}`);
  console.log(`Ошибок: ${stats.errors}, предупреждений: ${stats.warnings}. Отчёт: ${path.relative(process.cwd(), path.join(repDir, 'import_report.md'))} и .csv`);
  if (flag('--strict') && stats.errors) process.exit(1);
})().catch((e) => { console.error('Сбой сборки:', e); process.exit(2); });
