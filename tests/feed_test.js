#!/usr/bin/env node
'use strict';
const path = require('path');
const assert = require('assert');
const prev = require('../scripts/sources/telegram_preview.js');

function ok(name, cond) { if (!cond) { console.error('FAIL ' + name); process.exitCode = 1; } else console.log('PASS ' + name); }

ok('цена 900р', prev.extractPrice('Распродажа 900р').min === 900);
ok('цена диапазон 1500–1800₽', prev.extractPrice('1500–1800₽').min === 1500 && prev.extractPrice('1500–1800₽').max === 1800);
ok('опт 800 розница 1500 руб', prev.extractPrice('опт 800 розница 1500 руб').min === 800 && prev.extractPrice('опт 800 розница 1500 руб').max === 1500);
ok('рост 164 не цена', prev.extractPrice('Размеры 42-48, рост 164').min == null);
ok('цену не выдумываем без числа', prev.extractPrice('Красивая шубка, размерный ряд').min == null);
ok('contra Nike', prev.isContraText('Кроссовки Nike опт'));
ok('contra реплика', prev.isContraText('Люкс реплика 1:1'));
ok('обычный текст не contra', !prev.isContraText('Шубка-бомбер, размерный ряд 42-54'));
ok('категория джоггеры', prev.guessCategory('Джоггеры флис чёрные опт', 'Одежда') === 'Штаны и джоггеры');
ok('wholesale пакет', prev.wholesaleFlags('цена за один пакет 500').indexOf('упаковка') >= 0);
ok('wholesale опт от N шт', prev.wholesaleFlags('Опт от 5 шт, цена 3500 руб').indexOf('опт') >= 0);

// FeedUI is a browser file; evaluate key period cutoffs via copy is heavy — skip.

ok('title: эмодзи и NEW с начала', prev.titleFromText('🔝💥🔝NEW ⚡️🔝⚡️NEW🔝💥🔝\nДетские праздничные платья', '') === 'Детские праздничные платья');
ok('title: хештеги', prev.titleFromText('#sale #new\nПлатье синее опт', '') === 'Платье синее опт');
ok('title: пустая служебная строка → fallback', prev.titleFromText('❣️🎄 NEW Collection 🎄❣️', 'Детская одежда · Магазин') === 'Детская одежда · Магазин');
ok('title: новинка не остаётся заголовком', prev.titleFromText('НОВИНКА + НОВЫЙ ЦВЕТ\nПлатье вечернее', '') === 'Платье вечернее');
ok('contra канала nike_opt', prev.isContraSource('nike_opt', 'Магазин'));
ok('contra канала ChromeHeartsShop', prev.isContraSource('ChromeHeartsShop', ''));
ok('обычный канал не contra', !prev.isContraSource('babata00', 'Шубки корпус А'));

// ---- раунд 2: enrich (контакт, склейка, история цен) ----
const en = require('../scripts/enrich_feed.js');
ok('контакт: @username из поста', en.extractContact('Для заказа ✉️@Jamall1822', 'P182223') === 'Jamall1822');
ok('контакт: t.me/username', en.extractContact('Пишите t.me/opt_manager', 'chan') === 'opt_manager');
ok('контакт: сам канал не считается', en.extractContact('@mychan подпишись', 'mychan') === '');
ok('контакт: t.me/+номер никогда', en.extractContact('https://t.me/+79991234567', 'chan') === '');
ok('контакт: боты пропускаем', en.extractContact('@SaveBot', 'chan') === '');
ok('dHash: хэмминг', en.hamming('ffff0000ffff0000', 'ffff0000ffff0001') === 1);
ok('dHash: однотонное фото не склеиваем', !en.usableHash('0000000000000000') && en.usableHash('86c9eeef0b3babfb'));
const mk = (id, sup, price, date, extra) => Object.assign({ id, supplierId: sup, priceMin: price, date, title: 'Куртка зимняя мужская парка капюшон', category: 'Куртки' }, extra || {});
{
  const items = [mk('a/1', 'A', 3000, '2026-12-01T10:00:00Z', { dhash: '86c9eeef0b3babfb' }), mk('b/1', 'B', 2500, '2026-12-01T11:00:00Z', { dhash: '86c9eeef0b3babfa' }),
    mk('c/1', 'C', 900, '2026-12-01T12:00:00Z', { dhash: '1111eeef0b3b0000', title: 'Шапка вязаная', category: 'Аксессуары' })];
  const n = en.groupItems(items);
  ok('склейка: одинаковое фото у двух поставщиков', n === 1 && items[0].grp && items[0].grp === items[1].grp && !items[2].grp);
}
{
  const items = [mk('a/1', 'A', 3000, '2026-12-01T10:00:00Z'), mk('a/2', 'A', 3100, '2026-12-02T10:00:00Z')];
  ok('склейка: один поставщик — не группа', en.groupItems(items) === 0 && !items[0].grp);
  const items2 = [mk('a/1', 'A', 3000, '2026-12-01T10:00:00Z'), mk('b/7', 'B', 2900, '2026-12-01T10:00:00Z', { title: 'Куртка зимняя мужская парка капюшон!' })];
  ok('склейка: одинаковое название в категории', en.groupItems(items2) === 1);
}
{
  const h0 = { version: 1, series: {} };
  const items = [mk('a/1', 'A', 3000, '2026-12-01T10:00:00Z', { dhash: '86c9eeef0b3babfb' }), mk('a/2', 'A', 3000, '2026-12-02T10:00:00Z', { dhash: '86c9eeef0b3babfb' }),
    mk('a/3', 'A', 2600, '2026-12-03T10:00:00Z', { dhash: '86c9eeef0b3babfb' })];
  const now = Date.parse('2026-12-04T00:00:00Z');
  const h1 = en.updateHistory(JSON.parse(JSON.stringify(h0)), items, now);
  const h2 = en.updateHistory(JSON.parse(JSON.stringify(h1)), items, now);
  const s = h1.series['A|' + en.productKey(items[0])];
  ok('история цен: одинаковые подряд сжаты', s && s.length === 2 && s[0].p === 3000 && s[1].p === 2600);
  ok('история цен: повторный запуск ничего не меняет', JSON.stringify(h1) === JSON.stringify(h2));
  en.applyHistory(items, h1);
  ok('история цен: стрелка вниз и прошлая цена', items[2].prevPrice === 3000 && items[2].priceHist.length === 2 && items[0].prevPrice == null);
  const banner = [mk('z/1', 'Z', 1300, '2026-12-01T10:00:00Z', { dhash: '86c9eeef0b3babfb', title: 'Духи Ваниль 50 мл' }), mk('z/2', 'Z', 2800, '2026-12-02T10:00:00Z', { dhash: '86c9eeef0b3babfb', title: 'Новое поступление пудра' })];
  const hb = en.updateHistory({ version: 1, series: {} }, banner, now); en.applyHistory(banner, hb);
  ok('история цен: один баннер на разные товары — не история', banner[1].prevPrice == null);
  const album = [mk('y/1', 'Y', 1300, '2026-12-03T08:02:00Z', { dhash: '86c9eeef0b3babfb' }), mk('y/2', 'Y', 2800, '2026-12-03T08:03:00Z', { dhash: '86c9eeef0b3babfb' })];
  const ha = en.updateHistory({ version: 1, series: {} }, album, now); en.applyHistory(album, ha);
  ok('история цен: разные цены с разницей в минуту — не изменение цены', album[1].prevPrice == null);
}

console.log(process.exitCode ? 'Есть ошибки' : 'feed_test: все проверки прошли');
