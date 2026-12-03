/* Реестр источников товаров. Чтобы добавить источник: создайте scripts/sources/<имя>.js с контрактом
 * из telegram_preview.js и добавьте его в список ниже. */
'use strict';
module.exports = {
  telegram_preview: require('./telegram_preview.js'),
};
