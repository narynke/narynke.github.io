/* telegram_preview.js — ЗАГЛУШКА источника «открытые веб-превью каналов t.me/s/<канал>».
 *
 * Сейчас НЕ РЕАЛИЗОВАНО и НЕ ДЕЛАЕТ НИКАКИХ СЕТЕВЫХ ЗАПРОСОВ: fetchProducts() сразу бросает ошибку.
 * Файл фиксирует контракт (интерфейс), чтобы автосбор можно было добавить, не трогая сайт и сборку каталога.
 *
 * КОНТРАКТ ИСТОЧНИКА (одинаковый для любого будущего источника — см. scripts/sources/index.js):
 *   name:         строка, уникальное имя источника
 *   fetchProducts(ctx) → Promise<ProductRow[]>
 *     ctx.suppliers   — массив видимых поставщиков из data/catalog.json (id, name, channel, markets…)
 *     ctx.since       — ISO-дата: брать только посты новее (необязательно)
 *     ctx.maxPostsPerChannel — ограничение на канал (необязательно)
 *     ctx.log(msg)    — вывод прогресса
 *   ProductRow — объект с колонками data/template_products.csv:
 *     product_group, title, category, price_min, price_max, photo_url, supplier_id, tg_post, post_alive, post_checked_at
 *     (supplier_id ОБЯЗАН совпадать с id поставщика из таблицы поставщиков: для канала это его имя в нижнем регистре)
 *
 * ЧТО ДОЛЖНА ДЕЛАТЬ БУДУЩАЯ РЕАЛИЗАЦИЯ (идея, не код):
 *   1. для каждого поставщика с каналом открывать https://t.me/s/<канал> (публичное веб-превью, без входа);
 *   2. разбирать блоки .tgme_widget_message: data-post="канал/номер", текст, фото (background-image), дату;
 *   3. из текста вытаскивать название и цену (правила или LLM), группу product_group определять по названию;
 *   4. делать паузы 2–4 с, честный User-Agent, соблюдать robots/лимиты, не обходить блокировки;
 *   5. вернуть строки ProductRow. Запись в CSV и слияние делает scripts/collect_products.js + scripts/build_catalog.js.
 * Все полученные строки пройдут ту же проверку, что и ручные (дубли, кривые ссылки, supplier_id) — см. отчёт сборки.
 */
'use strict';
module.exports = {
  name: 'telegram_preview',
  implemented: false,
  async fetchProducts(/* ctx */) {
    throw new Error('NOT_IMPLEMENTED: автосбор из t.me/s/<канал> пока не реализован (заглушка источника). Запросы к t.me/s не выполняются.');
  },
};
