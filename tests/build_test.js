// Проверка сборки каталога на «плохих» данных. Запуск: node tests/build_test.js
const { execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const root = path.join(__dirname, '..'), fx = path.join(__dirname, 'fixtures');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'build-test-'));
execFileSync('node', [path.join(root, 'scripts/build_catalog.js'), '--suppliers', path.join(fx, 'bad_suppliers.csv'), '--products', path.join(fx, 'bad_products.csv'),
  '--hidden', path.join(fx, 'hidden.csv'), '--out', path.join(tmp, 'catalog.json'), '--report-dir', tmp], { stdio: 'pipe' });
const cat = JSON.parse(fs.readFileSync(path.join(tmp, 'catalog.json'), 'utf8'));
const rep = fs.readFileSync(path.join(tmp, 'import_report.csv'), 'utf8');
let fail = 0;
const ok = (name, cond) => { console.log((cond ? 'PASS ' : 'FAIL ') + name); if (!cond) fail++; };
const has = (code, needle) => rep.split('\n').some((l) => l.includes('"' + code + '"') && (!needle || l.includes(needle)));
ok('разделитель ; определён, точки и скрытые после склейки', cat.suppliers.length === 2 && cat.hiddenSuppliers.length === 1);
ok('дубль поставщика (тот же канал, другой регистр) пропущен', has('duplicate', 'good_sup') && cat.suppliers.filter((s) => s.channel === 'good_sup').length === 1);
ok('пустое имя поставщика → ошибка', has('empty_required', 'supplier_name'));
ok('кривая ссылка t.me (слишком короткое имя) → предупреждение', has('bad_tg_link', 't.me/ab'));
ok('неизвестный рынок попал в отчёт', has('unknown_market', 'Рынок на Луне'));
ok('verified=«возможно» → предупреждение; без павильона — в полезных каналах', has('bad_value', 'возможно') && (cat.guides || []).some((g) => g.id === 'strange_ver'));
ok('verified=нет без павильона — в полезных каналах, не скрыт «до проверки»', (cat.guides || []).some((g) => g.id === 'unverified_x') && !cat.hiddenSuppliers.some((h) => h.id === 'unverified_x'));
ok('ручной список: «PAOLO   mark ЛЮБЛИНО » найден независимо от регистра/пробелов', cat.hiddenSuppliers.some((h) => h.id === 'paolo_x' && /контрафакт/.test(h.reason)));
ok('ручной список: несуществующая запись → предупреждение', has('hidden_not_found', 'Несуществующий'));
ok('скрытые не попали в suppliers', !cat.suppliers.some((s) => ['unverified_x', 'paolo_x', 'strange_ver'].includes(s.id)));
ok('без павильона — в «Полезных каналах», не в списке точек', (cat.guides || []).length === 4 && cat.suppliers.every((s) => s.pavilion) && !(cat.guides || []).some((g) => g.id === 'paolo_x'));
ok('непроверенные без павильона остаются в полезных каналах, ручной список — нет', (cat.guides || []).some((g) => g.id === 'unverified_x') && (cat.guides || []).some((g) => g.id === 'strange_ver') && cat.hiddenSuppliers.some((h) => h.id === 'paolo_x'));

ok('Садовод / ТЯК Москва → массив markets', JSON.stringify(cat.suppliers.find((s) => s.id === 'good_sup').markets) === '["Садовод","ТЯК"]');
ok('other_links разобраны с подписями', cat.suppliers.find((s) => s.id === 'good_sup').links.some((l) => l.l === 'Сайт' && l.u.startsWith('https://good.example')));
ok('дубль товара → ошибка', has('duplicate', 'Товар нормальный'));
ok('price_min > price_max поменяны местами', cat.products.find((p) => p.title === 'Товар с перепутанной ценой').priceMin === 1000);
ok('кривая ссылка на пост очищена с предупреждением', has('bad_tg_link', 'вот-ссылка'));
ok('товар с несуществующим supplier_id → ошибка', has('unknown_supplier', 'nobody_here'));
ok('товар без supplier_id → ошибка', has('empty_required', 'supplier_id'));
ok('товар без названия → ошибка', has('empty_required', 'title'));
ok('товар записи без павильона не попал в витрину', (has('supplier_guide') || has('supplier_hidden')) && !cat.products.some((p) => p.title === 'Товар от скрытого'));
ok('нечисловая цена и кривое фото → предупреждения', has('bad_price', 'abc') && has('bad_photo', 'not a url'));
ok('пост из другого канала → предупреждение', has('channel_mismatch', 'other_chan'));

// ---- новые правила: тип из пометок, склейка, контрафакт, ссылки ----
const Core = require(path.join(root, 'js/core.js'));

const flTg = Core.notesFlags('проверено 03.12.2026, статус: открывается_и_живой; verified: tg-пост 01.12.2026 (канал точки)');
ok('новая пометка «канал точки» → telegram', flTg.kind === 'telegram' && !flTg.conflict);
const flShow = Core.notesFlags('verified: tg-пост 02.12.2026 (витрина @sadovodtk)');
ok('новая пометка «витрина @канал» → showcase', flShow.kind === 'showcase');
const flCat = Core.notesFlags('verified: каталог 03.12.2026');
ok('новая пометка «каталог» → catalog', flCat.kind === 'catalog');
const flOld = Core.notesFlags('Последний пост в превью 10.11.2026. Карточка не открывалась.');
ok('старая фраза — запасное правило telegram', flOld.kind === 'telegram');
const flOldCat = Core.notesFlags('Карточка sadovodbazar.ru открывалась 01.12.2026');
ok('старая фраза карточки — запасное правило catalog', flOldCat.kind === 'catalog');
const flConflict = Core.notesFlags('verified: tg-пост 01.12.2026 (канал точки); verified: каталог 02.12.2026');
ok('противоречащие пометки помечаются, берётся лучший тип', flConflict.conflict && flConflict.kind === 'telegram' && flConflict.kinds.indexOf('catalog') >= 0);
ok('корень контрафакт в notes', Core.notesFlags('подозрение на контрафактные часы').contra);

ok('инвайт t.me/+хеш не считается телефоном', !!Core.parseTgChannel('https://t.me/+0uNO9Su-1UI4MjNi') && !Core.isPhoneTelegram('https://t.me/+0uNO9Su-1UI4MjNi'));
ok('t.me/+79001234567 — телефон, отбрасывается', Core.isPhoneTelegram('https://t.me/+79001234567') && !Core.parseTgChannel('https://t.me/+79001234567'));
ok('плейсхолдер [номер] отбрасывается', Core.isPhoneTelegram('https://t.me/+[номер не заносится]'));
const lk = Core.parseLinks('Сайт: https://shop.example.ru,); чат t.me/shopchan | https://vk.com/shop.');
ok('other_links: URL из смешанного текста, без хвостовой пунктуации, дедуп', lk.links.some((l) => l.u === 'https://shop.example.ru/') && lk.links.some((l) => /t\.me\/shopchan/i.test(l.u)) && !lk.links.some((l) => /\)$/.test(l.u)));
ok('@ник без слова Telegram не становится ссылкой', !Core.parseLinks('админ @somenick1234').links.some((l) => /somenick1234/.test(l.u)));
ok('@ник после «телеграм» становится ссылкой', Core.parseLinks('телеграм @somenick1234').links.some((l) => /t\.me\/somenick1234/i.test(l.u)));
ok('телефон в other_links не попадает в links', !Core.parseLinks('пишите t.me/+79001112233 | сайт https://ok.ru/x').links.some((l) => /7900/.test(l.u)));

function rec(name, market, pav, channel, verified, notes, links) {
  return { _line: 2, supplier_name: name, market: market, pavilion: pav, tg_channel: channel || '', other_links: links || '', verified: verified, notes: notes || '', category: 'Одежда', source: 'тест' };
}
const hidden = [{ _line: 2, supplier_name: 'Paolo Mark', tg_channel: '', supplier_id: '', reason: 'риск контрафакта: чужие бренды, 1:1' }];
const mergeRes = Core.buildCatalog({
  suppliers: [{ records: [
    rec('Dress Up', 'Садовод', 'Линия 24 · пав. 42', 'https://t.me/dressup1', 'да', 'verified: tg-пост 01.12.2026 (канал точки)'),
    rec('Trend shop', 'Садовод', 'линия 24, пав. 42', 'https://t.me/trendshop2', 'да', 'verified: каталог 01.12.2026'),
    rec('Витринный', 'Садовод', 'Линия 24 · пав. 42', '', 'да', 'verified: tg-пост 02.12.2026 (витрина @sadovodtk)', 'https://shop.example/a | https://shop.example/a'),
    rec('Люкс копия', 'Садовод', 'Д-47/1у Корпус Б', '', 'да', 'verified: каталог 01.12.2026, контрафактные часы'),
    rec('Сосед', 'Садовод', 'Д-47/1у Корпус Б', 'https://t.me/sosedok', 'да', 'verified: tg-пост 01.12.2026 (канал точки)'),
    rec('Официальный канал', 'Садовод', '', 'https://t.me/sadovodtk', 'да', 'verified: tg-пост 01.12.2026 (канал точки)'),
    rec('Чат без проверки', 'ТЯК Москва', '', 'https://t.me/tyakchatxx', 'нет', ''),
  ], label: 't' }],
  products: [],
  hidden: hidden,
  options: { unverifiedReason: 'до проверки', contraReason: 'контрафакт', aliases: { 'тяк москва': 'ТЯК' } }
});
const ms = mergeRes.stats, mc = mergeRes.catalog;
ok('склейка: группы 24-42 (3) и контрафактная точка (2)', ms.merge.mergeGroups === 2 && ms.merge.mergeRows === 5 && ms.merge.mergeCards === 2);
const card = mc.suppliers.find((s) => s.merged);
ok('склеенная карточка: все имена и все Telegram, тип лучший (telegram)', card && card.names.length === 3 && (card.channels || []).length >= 2 && card.kind === 'telegram' && /^stall-/.test(card.id));
ok('ссылки склейки без дублей', card && card.links.filter((l) => /shop\.example/.test(l.u)).length === 1);
ok('контрафакт одной строки скрывает всю точку', mc.hiddenSuppliers.some((h) => (h.name === 'Люкс копия' || h.name === 'Сосед' || (h.memberCount && h.memberCount === 2))) && !mc.suppliers.some((s) => /Люкс|Сосед/.test(s.name)));
ok('полезные каналы: без павильона, в т.ч. непроверенный; не в списке поставщиков', (mc.guides || []).length === 2 && mc.guides.some((g) => g.id === 'sadovodtk') && mc.guides.some((g) => g.channel === 'tyakchatxx') && !mc.suppliers.some((s) => s.guide || !s.pavilion));
ok('статистика showcase/telegram/catalog на сырых строках', ms.kindYes.telegram === 3 && ms.kindYes.catalog === 2 && ms.kindYes.showcase === 1);

ok('пометка «не склеивать по павильону» без учёта регистра', Core.notesFlags('Не склеивать по павильону.').noMerge && Core.notesFlags('НЕ СКЛЕИВАТЬ ПО ПАВИЛЬОНУ').placeUnclear && !Core.notesFlags('павильон не указан').noMerge);

const noMergeRes = Core.buildCatalog({
  suppliers: [{ records: [
    rec('Только корпус А — один', 'Садовод', 'Корпус А', 'https://t.me/korpus_a_one', 'да', 'verified: каталог 01.12.2026. Не склеивать по павильону.'),
    rec('Только корпус А — два', 'Садовод', 'Корпус А', 'https://t.me/korpus_a_two', 'да', 'verified: каталог 01.12.2026. не склеивать по павильону'),
    rec('Точка 2В-82', 'Садовод', 'Корпус А · пав. 2В-82', 'https://t.me/exactstall', 'да', 'verified: tg-пост 01.12.2026 (канал точки)'),
    rec('Сосед без пометки 1', 'Садовод', 'Линия 1 · пав. 2', 'https://t.me/line1pav2a', 'да', 'verified: каталог 01.12.2026'),
    rec('Сосед без пометки 2', 'Садовод', 'Линия 1 · пав. 2', 'https://t.me/line1pav2b', 'да', 'verified: каталог 01.12.2026'),
    rec('С пометкой на том же месте', 'Садовод', 'Линия 1 · пав. 2', 'https://t.me/line1skip', 'да', 'verified: каталог 01.12.2026. Не склеивать по павильону.'),
    rec('Контрафакт грубый адрес', 'Садовод', 'Корпус Б', '', 'да', 'verified: каталог 01.12.2026, контрафакт. Не склеивать по павильону.'),
  ], label: 't' }],
  products: [],
  hidden: [],
  options: { unverifiedReason: 'до проверки', contraReason: 'контрафакт', aliases: {} }
});
const nmc = noMergeRes.catalog, nms = noMergeRes.stats;
const a1 = nmc.suppliers.find((s) => s.channel === 'korpus_a_one' || s.id === 'korpus_a_one');
const a2 = nmc.suppliers.find((s) => s.channel === 'korpus_a_two' || s.id === 'korpus_a_two');
ok('две записи «только корпус А» с пометкой не склеиваются', a1 && a2 && a1.id !== a2.id && !a1.merged && !a2.merged);
ok('у них плашка «место уточняйте» и свой стабильный id (не stall-sadovod-k-a)', a1 && a1.placeUnclear && a2.placeUnclear && a1.id === 'korpus_a_one' && a2.id === 'korpus_a_two' && !nmc.suppliers.some((s) => s.id === 'stall-sadovod-k-a'));
ok('старые id этих записей ведут на их отдельные карточки (map через memberIds/id)', a1.id === 'korpus_a_one' && a2.id === 'korpus_a_two');
const stillMerged = nmc.suppliers.find((s) => s.merged && (s.names || []).some((n) => /Сосед без пометки/.test(n)));
const skipped = nmc.suppliers.find((s) => s.channel === 'line1skip' || s.id === 'line1skip');
ok('соседи без пометки на том же месте по-прежнему склеиваются', stillMerged && stillMerged.memberCount === 2 && stillMerged.names.length === 2);
ok('запись с пометкой на том же месте не входит в склейку и имеет плашку', skipped && !skipped.merged && skipped.placeUnclear && skipped.id === 'line1skip');
ok('id склейки stall-sadovod-k-a не создаётся', !nmc.suppliers.some((s) => s.id === 'stall-sadovod-k-a') && !nmc.hiddenSuppliers.some((h) => h.id === 'stall-sadovod-k-a'));
ok('контрафакт с пометкой «не склеивать» скрыт отдельно, не тянет соседей', nmc.hiddenSuppliers.some((h) => /Контрафакт грубый/.test(h.name)) && nmc.suppliers.some((s) => s.id === 'korpus_a_one'));
ok('счётчик noMerge: 4 строки, 3 на витрине', nms.noMerge.all === 4 && nms.noMerge.visible === 3, JSON.stringify(nms.noMerge));

ok('грубый адрес: «Корпус А», «Линия 24», «не указан», «не уточнен»',
  Core.pavilionIsCoarse('Корпус А') && Core.pavilionIsCoarse('Линия 24') && Core.pavilionIsCoarse('Корпус 1, 2 этаж')
  && Core.pavilionIsCoarse('павильон не указан') && Core.pavilionIsCoarse('место не уточнён') && Core.pavilionIsCoarse('место не уточнен')
  && Core.pavilionIsCoarse('Линии СТ-3, СТ-4, СТ-6'));
ok('точное место не грубое: линия+пав, 2В-104, секция, Н15-81',
  !Core.pavilionIsCoarse('Линия 27 · пав. 10') && !Core.pavilionIsCoarse('Корпус Б · пав. 2В-104у') && !Core.pavilionIsCoarse('2В-104')
  && !Core.pavilionIsCoarse('секция Г-43') && !Core.pavilionIsCoarse('К-37') && !Core.pavilionIsCoarse('Н15-81')
  && !Core.pavilionIsCoarse('Линия 23-113') && !Core.pavilionIsCoarse(''));
ok('пустой pavilion не считается грубым для карточки (это канал рынка)', Core.pavilionIsCoarse('') === false && Core.pavilionIsCoarse(null) === false);

const coarseRes = Core.buildCatalog({
  suppliers: [{ records: [
    rec('Только корпус без пометки 1', 'Садовод', 'Корпус А', 'https://t.me/ca_one', 'да', 'verified: каталог 01.12.2026'),
    rec('Только корпус без пометки 2', 'Садовод', 'Корпус А', 'https://t.me/ca_two', 'да', 'verified: каталог 01.12.2026'),
    rec('Не указан А', 'ТЯК Москва', 'павильон не указан', 'https://t.me/unk_a', 'да', 'verified: каталог 01.12.2026'),
    rec('Не указан Б', 'ТЯК Москва', 'Павильон не указан', 'https://t.me/unk_b', 'да', 'verified: каталог 01.12.2026'),
    rec('Топ-Топ 27-10', 'Садовод', 'Линия 27 · пав. 10', 'https://t.me/toptopobuvv', 'да', 'verified: tg-пост 01.12.2026 (канал точки)'),
    rec('Шапки 27-10', 'Садовод', 'Линия 27 · пав. 10', 'https://t.me/shapki_marketplace', 'да', 'verified: каталог 01.12.2026'),
    rec('Люкс 2В-104', 'Садовод', 'Корпус Б · пав. 2В-104у', 'https://t.me/lux104a', 'да', 'verified: каталог 01.12.2026'),
    rec('Сосед 2В-104', 'Садовод', 'Корпус Б · пав. 2В-104у', 'https://t.me/lux104b', 'да', 'verified: каталог 01.12.2026'),
    rec('Официальный пустой', 'Садовод', '', 'https://t.me/sadovodtk2', 'да', 'verified: tg-пост 01.12.2026 (канал точки)'),
  ], label: 't' }],
  products: [], hidden: [],
  options: { unverifiedReason: 'до проверки', contraReason: 'контрафакт', aliases: { 'тяк москва': 'ТЯК' } }
});
const cc = coarseRes.catalog, cs = coarseRes.stats;
const c1 = cc.suppliers.find((s) => s.id === 'ca_one' || s.channel === 'ca_one');
const c2 = cc.suppliers.find((s) => s.id === 'ca_two' || s.channel === 'ca_two');
ok('без пометки в notes «Корпус А» не склеивается и имеет «место уточняйте»', c1 && c2 && c1.id !== c2.id && !c1.merged && c1.placeUnclear && c2.placeUnclear);
const u1 = cc.suppliers.find((s) => s.channel === 'unk_a' || s.id === 'unk_a');
const u2 = cc.suppliers.find((s) => s.channel === 'unk_b' || s.id === 'unk_b');
ok('«павильон не указан» на одном рынке — две отдельные карточки', u1 && u2 && u1.id !== u2.id && !u1.merged && u1.placeUnclear);
const g2710 = cc.suppliers.find((s) => s.merged && /27/.test(s.pavilion || '') && (s.names || []).some((n) => /Топ-Топ/.test(n)));
ok('точное место «Линия 27 · пав. 10» по-прежнему склеивается', g2710 && g2710.memberCount === 2 && /^stall-/.test(g2710.id) && !g2710.coarsePav);
const g104 = cc.suppliers.find((s) => s.merged && /2[Вв]-104/.test(s.pavilion || ''));
ok('точное место «2В-104у» по-прежнему склеивается', g104 && g104.memberCount === 2);
ok('пустой pavilion остаётся в полезных каналах, не карточкой поставщика', (cc.guides || []).some((g) => g.channel === 'sadovodtk2' || g.id === 'sadovodtk2') && !cc.suppliers.some((s) => s.channel === 'sadovodtk2'));
ok('новое правило сверх пометок посчитано (4 грубых без notes: два Корпус А и два «не указан»)', cs.noMerge.extra === 4 && cs.noMerge.notes === 0 && cs.noMerge.groupsBroken === 2, JSON.stringify(cs.noMerge));

console.log(fail ? `\nПровалено: ${fail}` : '\nВсе проверки сборки пройдены');
fs.mkdirSync(path.join(root, 'reports'), { recursive: true });
fs.copyFileSync(path.join(tmp, 'import_report.md'), path.join(root, 'reports/import_report_fixture.md'));
process.exit(fail ? 1 : 0);
