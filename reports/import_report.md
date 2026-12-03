# Отчёт об импорте

Собрано: 2026-12-03T13:00:09.917Z

## Итого

- Поставщиков импортировано (реальных, без демо): **689**
- Видно на сайте: **621**; скрыто: **68**
  - скрыто по причине «до проверки»: 60
  - скрыто по причине «контрафакт»: 6
  - скрыто по причине «риск контрафакта: чужие бренды, 1:1»: 2
- Поставщиков в каталоге всего (вместе с демо-владельцами демо-товаров): **629**; без товаров: 622
- Товаров в каталоге: **19** (из 19 строк)
- Ошибок (строка пропущена): **0**; предупреждений (строка принята, поле поправлено): **520**; информационных записей: 68

## Источники

- data/suppliers.csv: 689 строк
- (демо) data/demo/suppliers.csv: 8 строк
- (демо) data/demo/products.csv: 19 строк

## Рынки (видимые реальные поставщики; один поставщик может быть на нескольких рынках)

| Рынок | Поставщиков |
|---|---|
| Садовод | 606 |
| ТЯК | 11 |
| Южные ворота | 8 |

### Неизвестные варианты названий рынков (нет в MARKET_ALIASES в js/config.js)

Нет — все названия распознаны.

### Значения verified

Других значений, кроме «да»/«нет», нет. Пустое значение считается «нет».

## Типы проверки (среди verified=да)

Признак берётся из формулировок, которые пишет `scripts/verify_suppliers.py` (apply). Поле «открывается_и_живой» стоит у всех проверенных и само по себе тип не отличает.

| Тип | Признак в notes | Среди verified=да | На витрине |
|---|---|---:|---:|
| Активен в Telegram | «Последний пост в превью» и нет фразы про «другую точку» | 98 | 90 |
| Из каталога рынка | карточка/синхронизация sadovodbazar.ru или канал «другой точки» при свежей карточке каталога | 531 | 531 |
| Не определён | нет этих фраз | 0 | 0 |

Ожидание Координатора: 98 активных в Telegram и 533 из каталога среди *всех* verified=да. На витрине цифры меньше, если часть этих записей скрыта (контрафакт в notes, ручной список).

## Место и канал

Фразы (без учёта регистра):
- «место уточняйте»: **источники расходятся** (адрес в описании канала не совпал с CSV, павильон не меняли).
- «канал может быть другой точки»: **Указанный Telegram, похоже, принадлежит другой точке**. Отдельная пометка, серьёзнее расхождения адреса.

| Флаг | Во всём CSV | Среди verified=да | На витрине |
|---|---:|---:|---:|
| Место уточняйте | 36 | 32 | 31 |
| Канал может быть другой точки | 15 | 13 | 13 |

## Контрафакт в notes

Найдено записей с корнем «контрафакт» (контрафакта, контрафактный…): **8**. Все скрыты, даже при verified=да.

| Поставщик | канал | Причина в отчёте скрытия | Ещё и в ручном списке |
|---|---|---|---|
| SADOVODBAZA.RU / интернет-магазин/витрина | sadovodbaza | контрафакт | нет |
| StylePeace / Обувь оптом (ТК Садовод 27-10) | obuvmoskvaopt | контрафакт | нет |
| ОБУВЬ САДОВОД Ст4-83 | st483cross | контрафакт | нет |
| ru_shop35 (@opt_1515) | opt_1515 | контрафакт | нет |
| Paolo Mark Люблино | paolomark_lublino | риск контрафакта: чужие бренды, 1:1 | да |
| KOLOBOK / товары из Китая | kolobok_opt | риск контрафакта: чужие бренды, 1:1 | да |
| KAMILI / Женская одежда / Садовод КБ 1Б-44/46 | vogue1820 | контрафакт | нет |
| Сумки Женские 23 линия 13 павильон Садовод. | sumkisadovod29 | контрафакт | нет |

## Скрытые поставщики

| Поставщик | id | Причина | Способ |
|---|---|---|---|
| ТЯК «Москва»: поддержка (официальный чат) | optmoskva_chat | до проверки | verified |
| Общение ТК «Южные Ворота» (официальный чат) | yugnie_vorota_chat | до проверки | verified |
| САДОВОД ПОСТАВЩИКИ (чат) | sadovod_baza_ru | до проверки | verified |
| Рынок Садовод чат | sadovodch | до проверки | verified |
| САДОВОД ПОСТАВЩИКИ / ОДЕЖДА | tovary_obuv | до проверки | verified |
| SADOVODBAZA.RU / интернет-магазин/витрина | sadovodbaza | контрафакт | контрафакт в notes |
| ТЯК Москва Люблино Чат | lublino_tyak_moskva_rynok | до проверки | verified |
| ТЯК МОСКВА ЧАТ (@lublino_tyak_moskva_rynok1) | lublino_tyak_moskva_rynok1 | до проверки | verified |
| РЫНОК ТЯК МОСКВА / ПОСТАВЩИКИ ЛЮБЛИНО (чат) | rinok_moskva | до проверки | verified |
| Южные ворота Чат ТК Рынок | yuzhnye_vorota_moskva_rynok | до проверки | verified |
| ОПТОМ: Садовод, ТЯК, Южные Ворота (чат) | wholesalemsk | до проверки | verified |
| Поиск товаров оптом Садовод, ТЯК, Южные Ворота | opt_moskva_lublino_sadovod | до проверки | verified |
| Рынок Садовод / Люблино / Южные ворота (рекламный канал) | sadavodo | до проверки | verified |
| Садовод.shop / Оптовые закупки | sadovod_shop_opt | до проверки | verified |
| Товары с ТЯК Москва, Садовод, Южные Ворота | tkuvru | до проверки | verified |
| StylePeace / Обувь оптом (ТК Садовод 27-10) | obuvmoskvaopt | контрафакт | контрафакт в notes |
| SOPHIA SHOP (чат точки) | olim_b2g85 | до проверки | verified |
| ОБУВЬ САДОВОД Ст4-83 | st483cross | контрафакт | контрафакт в notes |
| luxshopobuv / обувь премиум | luxshopobuv | до проверки | verified |
| ru_shop35 (@opt_1515) | opt_1515 | контрафакт | контрафакт в notes |
| Sadovod 21-21 / корейская одежда | sadovod2121 | до проверки | verified |
| Paolo Mark Люблино | paolomark_lublino | риск контрафакта: чужие бренды, 1:1 | ручной список |
| KOLOBOK / товары из Китая | kolobok_opt | риск контрафакта: чужие бренды, 1:1 | ручной список |
| PoMa / мужская одежда 1У-78 | y78clothingmen | до проверки | verified |
| «ТЯК Москва» 2М-73 (чат точки) | optbaaridinov | до проверки | verified |
| Поставщик детской и подростковой одежды (ТЯК 2Д-79) | postavschik-detskoy-i-podrostkovoy-odezhdy-tyak-2d-79-tyak-2d-79 | до проверки | verified |
| Южные ворота 22-60 / товары для дома | shopchinatovari | до проверки | verified |
| Поставщик электроники Т20-126-128 | postavschik-elektroniki-t20-126-128-yuzhnye-vorota-t20-126-128 | до проверки | verified |
| Поставщик инструментов Ф22-107 | postavschik-instrumentov-f22-107-yuzhnye-vorota-f22-107 | до проверки | verified |
| Поставщик хозтоваров К11-110 / Л12-111-113 | postavschik-hoztovarov-k11-110-l12-111-113-yuzhnye-vorota-k11-110-l12-111-113 | до проверки | verified |
| Поставщик электроники Н15-81 | postavschik-elektroniki-n15-81-yuzhnye-vorota-n15-81 | до проверки | verified |
| ОТХ / магазин инструментов | oth-magazin-instrumentov-yuzhnye-vorota-a1-liniya-pavilony-73-i-76-1-etazh | до проверки | verified |
| Arciv / магазин инструментов / сварка | arciv-magazin-instrumentov-svarka-yuzhnye-vorota-a1-liniya-pavilon-65-1-etazh | до проверки | verified |
| Магазин электротранспорта и запчастей | magazin-elektrotransporta-i-zapchastey-yuzhnye-vorota-s19-ryad-pavilony-113-117-1-etazh | до проверки | verified |
| CHUKIEN | chukienct673 | до проверки | verified |
| “ELSA” Штучная Обувь / ТК Садовод 30-61 | roztormsk | до проверки | verified |
| Fayz Shop / Б 2Г-33 Рынок Садовод | fayzshop2002 | до проверки | verified |
| Дом Текстиля Постельное белье 2в-47 К. А | farhod2002adbunazarov | до проверки | verified |
| 28-20 МИР ИГРУШЕК ПО НИЗКИМ ЦЕНАМ | igrushki37 | до проверки | verified |
| Fashion Team / Садовод 2Д-79 корпус Б | sadovod_2d_79 | до проверки | verified |
| KAMILI / Женская одежда / Садовод КБ 1Б-44/46 | vogue1820 | контрафакт | контрафакт в notes |
| ТЕКСТИЛЬ ОПТОМ РЫНОК САДОВОД | whatsapp | до проверки | verified |
| Садовод игрушки 30-99 | kamarovvvv | до проверки | verified |
| Alibery 30-59 мужские обувь, кроссовки садовод | ma_med1 | до проверки | verified |
| Садовод Посуда Корпус 1 (Дракон сити) 1В 32-34 | sadovod_posuda_8_14 | до проверки | verified |
| Женская одежда Рынок Садовод К Б 2г-21 | hikmat021 | до проверки | verified |
| Детская Одежда Садовод линия 25-90 | sadovod2590 | до проверки | verified |
| Парфюмерия ТК Садовод | vapeshopsadavod | до проверки | verified |
| NABISHOP СУМКИ / Садовод 23-82 | nabi-23-63 | до проверки | verified |
| Женская Luxe обувь / Садовод 26-24(Юсиф) | yusif1145 | до проверки | verified |
| 2Д-24 корпус А Спортивные Костюмы Садовод | pricevroznictsu | до проверки | verified |
| Женская одежда Садовод 24 108 | sadovod24108 | до проверки | verified |
| Fira.sadovod | muhammadfirfir | до проверки | verified |
| ЭЛЕКТРОНИКА САДАВОД ТЦ КОРПУС Б 2 ЭТАЖ РЯД Г100 | opt_elektronika | до проверки | verified |
| Сумки Женские 23 линия 13 павильон Садовод. | sumkisadovod29 | контрафакт | контрафакт в notes |
| ♛ Женские_Головные Уборы LUX ♛ | kepki_bezbolki | до проверки | verified |
| РУБЛЕВ САДОВОД 2Д-28 КОРПУС А | rublev-2g-17 | до проверки | verified |
| Женский Стиль / ТК Садовод 24-35 | wholesale18s | до проверки | verified |
| Магазин "Акция" ТК Садовод 24-35 | optmsad1 | до проверки | verified |
| Парфюм люкс Садовод | parfumsadovod2 | до проверки | verified |
| 𝐙𝐀𝐑𝐈𝐍𝐀-𝐅𝐀𝐒𝐇𝐈𝐎𝐍 / 2Г-68 КОРПУС-Б | zarina2299 | до проверки | verified |
| Мужская и женская обувь САДОВОД 27-84 | obuvmannn | до проверки | verified |
| STEPP обувь штучно 28-58 | obuv2858 | до проверки | verified |
| Zhakhongir Kuganov | sadovod61odejda | до проверки | verified |
| Fazliddin Yusupov | yusuf | до проверки | verified |
| • Новогодние Товары и цветы • Raya • СТ 7 -201 | noviy_god_cveti_raya | до проверки | verified |
| Рыбконтора | rybkontora_bot | до проверки | verified |
| Bich Phuong | pc2b_07_cadovod | до проверки | verified |

## Сводка по типам проблем

| Уровень | Таблица | Код | Кол-во |
|---|---|---|---|
| info | hidden | hidden_manual | 2 |
| info | suppliers | hidden_unverified | 66 |
| warning | suppliers | duplicate_name | 4 |
| warning | suppliers | no_channel | 516 |

## Ошибки (0)

Нет.

## Предупреждения (520)

| Таблица | Строка | Ключ | Поле | Код | Сообщение | Значение |
|---|---|---|---|---|---|---|
| suppliers | 8 | sadovod | supplier_name | duplicate_name | То же имя и рынок, что у «moskvasadovod» — возможный дубль | Рынок САДОВОД Поставщики |
| suppliers | 63 | Поставщик детской и подростковой одежды (ТЯК 2Д-79) | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 70 | Поставщик электроники Т20-126-128 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 71 | Поставщик инструментов Ф22-107 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 72 | Поставщик хозтоваров К11-110 / Л12-111-113 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 73 | Поставщик электроники Н15-81 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 74 | ОТХ / магазин инструментов | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 75 | Arciv / магазин инструментов / сварка | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 76 | Магазин электротранспорта и запчастей | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 77 | Женская одежда - Садовод 22-85 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 79 | Брендовая женская одежда Б 2Г- 45 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 80 | Одежда мужская и женская корпус Б -2 -3 -24 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 81 | Новогодние товары / Новый Год 30-61 / ТК Садовод | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 82 | ТапОК в ТК Садовод 30-61 / Домашние Тапочки ОПТ | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 83 | "ELSA" Мужская обувь Оптом / ТК Садовод 30-61 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 85 | Садовод 1В-09 Корпус А. женские кофты | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 86 | Садовод Женская Одежда / Корпус Б 2д-33 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 87 | ДОМАШНЯЯ ОДЕЖДА МИР 2Г-30 корпус А | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 88 | Женская Одежда ClothesLab К,А 2-2-14 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 90 | Женская Одежда ТК Садовод 2Г-29 корпус Б | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 91 | РАДОСТЬ ДЕТЯМ ОПТОМ | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 92 | ТК"Садовод" 30-89 Магазин для вашего дома | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 93 | Подарки - Флористика-Садавод-31_71_73 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 95 | Яркий стиль / Садовод 24-30 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 96 | Товар для дома тк садовод ряд 28-96 место | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 97 | Алик Корпус Б. 2Г-67 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 99 | Канцтовары садовод 13-64 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 100 | 1000 МЕЛОЧЕЙ (САДОВОД 30-64) | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 101 | ЗАКОЛКИ - РЕЗИНКИ 30-64 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 102 | АКСЕСУАРЫ ДЛЯ ВОЛОС. САДОВОД 30-64 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 103 | ЗАКОЛКИ РЕЗИНКИ ДЛЯ ВОЛОС 30/64 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 104 | Электроника 1001 Мелочей Садовод 1 Корпус 1Г 06 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 105 | 1001 Мелочей ТК Садовод 28 ЛИНИЯ 83 ПАВИЛЬОН | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 106 | Мир Игрушки 28линия 72павильон | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 107 | Тапки женские, мужские, детские 27-100 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 108 | Fayz Shop / Б 2Г-33 Рынок Садовод | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 109 | детская одежда корпус А 1д-83 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 111 | Фотоальбомы фоторамки и настольные игры 28-84 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 113 | Dress Up / Одежда Садовод 24-42 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 114 | "Trend shop" Женская одежда / ТК Садовод 24-42 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 115 | Текстиль для дома Анк 37 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 116 | Искусственные Цветы ТК Садовод | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 117 | MAXIM Upakovka_ Садовод линия 30 место 91-93-95 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 118 | 1В-93 / Корпус А/ Садовод/Лосины/джинсы/ брюки | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 119 | КОСМЕТИКА, БЫТ. ХИМИЯ, ДУХИ САДОВОД К А 2-2-04 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 120 | PARFUM RIDA А 2-2-2 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 121 | Женская одежда платья | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 124 | Женская одежда корпус А : 2А-73 Садовод | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 125 | Group Одежда! ТЦ Садовод, корпус A 2А-73. | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 126 | Женская одежда ТК Садовод 24-92 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 127 | Птичий Рынок 4 вход. 2 ряд 40.42 ПАВЕЛИОН. | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 128 | SAKHI / Женская Одежда / Садовод 24-85 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 131 | Amrik Shop / ТК Садовод 24 60 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 132 | Женская одежда / Садовод 24 60 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 134 | Текстиль Люкс / Садовод Анк-34 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 135 | Смешные Цены Садовод КОРПУС А-2А-55 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 136 | Стильная Одежда IKROM Тц Б2г-71 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 137 | Baby ShopeМягкие-игрушки на Садоводе. | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 138 | Носки и колготки оптом рынок Садовод К А 2Д-47 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 139 | 🧸TREND TOYS 🧸 Самий низкий цена Только оптом | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 141 | Обувь ШТУЧНО / Габиль / СТ7-201 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 142 | Детские игрушки | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 144 | Искусственные цветы для кладбища и декора | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 145 | Женская одежда / Садовод корпус А 2В-04 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 146 | 1000 мелочей, Tv-товары 30-89 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 148 | Корпус Б 2В-07 Мужская Одежда | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 150 | ДЕТСКАЯ ОБУВЫ ШТУЧНО ПРОДАЖА САДОВОД 27-57 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 151 | Time Shopping / Садовод 24-60 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 153 | Min Min Корпус А, 1Б-27 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 154 | Мужская Одежда / Usuf Shop / ТК Садовод 14 84 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 156 | Bilol Женской Одежда | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 157 | Носки оптм и розница | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 159 | Beby style / Детская обувь / Садовод 27-62 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 160 | Поставщик зонты и новогодние большие выбора | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 161 | Корейская косметика, духи, опт Садовод,ТЦА2-1-20 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 162 | ANTON SHOP / новый год / Искусственные Цветы | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 163 | ДИМА (линия 30 место 48 и 50 ) ТК САДОВОД | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 164 | men's clothing brand ст3-74 на против 27 линия | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 165 | ОБУВЬ ШТУЧНО Садовод 27-58 женская мужская обувь | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 167 | Наши игрушки 30 линия 77 павильон Садовод | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 168 | МЯГКИЕ ИГРУШКИ ОПТОМ /САДОВОД | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 170 | ОДЕЖДА ДЛЯ ВСЕЙ СЕМЬЕ / ТК САДОВОД | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 171 | Детская Одежда 25-30 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 173 | ТК Садовод // Ст6-46ау поставщик аксессуаров | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 175 | Женское Пальто Садовод | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 176 | Женская Одежда / ТК Садовод 24-45 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 177 | ПАЛЬТО ПЛАШИ ЭКО КОЖА ЭКО ШУБА КУРТКА | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 179 | Детская обувь (штучно) Садовод 24-93 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 180 | Lady Grace / ТК Садовод 24-42 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 181 | Женская модная одежда / 2А-66.Корпус.А. | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 182 | 1000 Мелочей (Садовод) 30-75 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 183 | 27-10 ЖЕНСКАЯ И МУЖСКАЯ ШАПКИ КОМПЛЕКТ + ТРОЙКА | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 184 | Женская одежда Садовод Fashion Dress | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 185 | Садовод Мир Посуды Корпус 1 1 этаже Л..В 32-34 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 186 | ОДЕЖДА САДОВОД 2А-49 кор-А | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 187 | KHUSRAV Садавод 2А-01 Корпус А | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 188 | Оптом Игрушки | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 189 | Жасмин - женская одежда / Садовод корпус А 2В-61 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 190 | Магазин Продуктов и Бытовой химии / Птичий Рынок | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 191 | Lumina Style «Садовод». Линия 24 павильон 12 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 192 | Поставщик Корзинка Плетёный | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 193 | Обувь женские Садовод 27-60 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 195 | Электроника и 1001 мелочей / Интернет магазин | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 196 | Женская одежда / Садовод / Akmal | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 199 | SIMIN / Женская одежда | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 201 | Jahon Stil / Садовод 2А-43 корпус Б | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 202 | Milano Moda ТК"Садовод 24-42 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 203 | НОСКИ ТРУСЫ КОЛГОТКИ САДОВОД К-А 2Д-34-36-38 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 204 | Текстиль для дома / корпус А 2Д-51 ТЦ Садовод | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 205 | ИГРУШКИ / БРЕЛКИ МЯГКИЕ / НОВЫЙ ГОД СТ6 - 91 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 207 | 18 линия 35 Место | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 208 | Нижнее бельё / Садовод 24-37 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 209 | Детская одежда и аксессуары | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 211 | STREET STYLE/Садовод/24~40 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 212 | Fashionista Садовод 24-20 / Женская одежда | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 213 | WOMAN_SHOP / САДОВОД 24-20 / ЖЕНСКАЯ ОДЕЖДА | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 214 | ЗАКОЛКИ - ОБОДКИ. САДОВОД 30-64.ОПТ И В РОЗНИЦУ) | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 215 | MAX MARA / САДОВОД 24-85 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 216 | SHARM / Садовод 2Г-75 корпус Б | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 217 | SHOP_BRAND САДОВОД 2В-34 КОРПУС А | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 218 | Мила / Большие размеры / Садовод 24-20 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 219 | Тарзан Толик № 4981801086 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 221 | SM.JEANS / ОПТОМ «ЛЮБЛИНО» | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 222 | Рынок Садовод Искусственный цветы | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 223 | ТК Садовод 1А–67 К.А / Обувь штучно и оптом | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 224 | Садовод 32 линия –106 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 225 | Somoniyon / Женская одежда / Садовод Б-2В-16 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 226 | Женская одежда / ТК Садовод к.А 2 - В - 82 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 227 | Женская Одежда Садовод / к.А 2В-82 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 231 | Распродажи Садовода А 2В-71 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 232 | ОБУВЬ ШТУЧНО ЖЕНСКАЯ МЕСТО 30- 59 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 233 | МИР ПЛАТЬЕВ / ТК САДОВОД 24-42 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 234 | Распродажа носки и трусы / К-А / 2Д-61/1У | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 235 | Женская одежда Murad shop 2в-51 К/А | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 236 | Mickey Club - Детская одежда оптом и в розницу | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 237 | ОБУВЬ ШТУЧНО ЖЕНСКАЯ САДОВОД ЛИНИЯ 30 - МЕСТО 59 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 238 | Мужская Одежда магазин линия 20-76 павильон | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 239 | Рынок Садовод | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 241 | Foteh / Садовод 2Г-37 корпус Б | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 242 | НОСКИ ОПТ И В РОЗНИЦУ(РЫНОК САДОВОД)К.А.2Б-17/1У | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 243 | ТК Садовод 1000 Мелочей 30 линия 76 павильон | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 244 | Цветы искусственные / Садовод 31-13 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 245 | Поставщик искусственный цветы ст5-245 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 246 | Vira / Бижутерия оптом / Садовод Б-2-1-24 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 248 | FASHION HOUSE.РЫНОК САДОВОД КОРПУС Б 2-4-11 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 249 | Мягкие Игрушки ТК САДОВОД 30-я Линия, 74 место | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 250 | ДЕТСКАЯ ОДЕЖДА 25-39 САДОВОД | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 252 | Текстиль оптом и в розницу / Садовод 2-2-24 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 253 | Одежда FAIZ / Садовод 2Г-44 Корпус Б | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 255 | Интернет-магазин Модний-Стил 27-37 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 256 | ЖЕНСКИЕ МУЖСКИЕ ОДЕЖДА Корпус А-2Д-68 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 257 | Корпус А.2Д-68.Женские одежды | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 258 | Носки, Трусы, Колготки / корпус А 2в-71 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 259 | НОВОГОДНИЕ ТОВАРЫ, СТ7-189/У ТКСАДОВОД | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 261 | 1000 МЕЛОЧЕЙ, 28 ЛИНИЯ 98 ПАВИЛЬОН, ТК САДОВОД | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 262 | Распродажа Садовод 24-107 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 264 | Садовод пижама женская тц 2в-14 корпус Б | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 267 | Поставщик Садовод Зонты и Новогодние товары | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 268 | Садовод А08 Женская Обувь Premium Дропшиппинг | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 269 | САДОВОД МУЖСКОЙ ОБУВЬ ШТУЧНО 24 - 95 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 270 | Мужская одежда Садовод Корпус Б 1Б-07 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 271 | GOLD SHOP корпус Б 2В-38 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 272 | В ТРЕНДЕ Садовод 24-18 (носки, колготки, джинсы) | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 273 | Детская обувь / ТК Садовод, к.А 2А-68 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 274 | Aroma Парфюм / Духи Садовод/ Парфюмерия | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 275 | САДАВОД ОБУВИ Корпус Б 2г-88 в розницу и оптом | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 276 | Распродаж носки трусы садовод 2Д-17/1у | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 277 | NABISHOP СУМКИ / Садовод 23-82 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 278 | Упаковка 30 линия 91-93-95-97 павильон | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 279 | Баха корпус А-2А-01 оптом и розница | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 281 | BABATA / Садовод корпус Б 2Д-68 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 282 | Обувь Женская штучно на Садоводе 27-70 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 283 | Женская обувь садовод 27-52 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 285 | Торговый оборудование 30-70/1 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 286 | SAFFURA PARFUMS - Оригинальная парфюмерия из ОАЭ | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 287 | 24-123 Odezhda Plus | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 288 | ДЕТСКИЙ ОДЕЖДА САДОВОД 25-39 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 289 | 2-1-19 (Корпус А) мужская одежда | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 290 | NemMal Верхняя одежда СТ9-23 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 291 | 1000 мелочи 28 линий 38-40 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 292 | Швейная Фурнитура ткСадовод тц ДРАКОН СИТИ, 3-34 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 293 | Kids play садовод 28 линия 96 павильон | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 294 | Мужская и женская обувь штучно 29-86(Садавод) | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 295 | FLORA - женская одежда / Садовод 24-58 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 296 | Одежда для всей семьи l Тк Садовод 24-58 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 297 | Модная женская одежда ТК Садовод 24-125 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 298 | Женская одежда 24-42 / ТК Садовод | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 299 | Tham Tieu | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 300 | Детская обувь ( ШТУЧНО ) САДОВОД 29-86 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 301 | Мягкие игрушки / Садовод 30-77 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 302 | 1В-51 садовод мужской одежда | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 303 | Текстиль для дома | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 305 | Мужская одежда I ТЦ Садовод КБ 2-4-16 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 306 | ОБУВЬ ШТУЧНО 27- линия 58- Контейнер | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 309 | SEDOSA-RUA Cosmetics Садовод 9-02 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 310 | 1000 мелочей ТК Садовод 30 линия 01 павильон | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 313 | KT FASHION / МУЖСКОЕ • ЖЕНСКОЕ • ШАРФЫ | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 314 | Полотенца и текстиль/Садовод 1в-102/1у Корпус А | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 316 | Мягкая игрушка 30-36-38 | tg_channel | no_channel | Нет канала Telegram |  |
| suppliers | 317 | ЖЕНСКАЯ ОБУВЬ ШТУЧНО 24-93 | tg_channel | no_channel | Нет канала Telegram |  |

…и ещё 320. Полный список — import_report.csv.

Номер строки — номер в исходном файле (строка 1 — заголовок).
