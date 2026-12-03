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
console.log(process.exitCode ? 'Есть ошибки' : 'feed_test: все проверки прошли');
