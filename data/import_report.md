# Отчёт об импорте

Собрано: 2026-12-03T14:17:18.326Z

## Итого

- Поставщиков импортировано (реальных, без демо): **1493**
- Карточек точек на витрине: **929**; скрыто карточек: **390** (строк в скрытых карточках: 391)
  - скрыто по причине «контрафакт»: 12
  - скрыто по причине «до проверки»: 376
  - скрыто по причине «риск контрафакта: чужие бренды, 1:1»: 2
- Полезных каналов рынка (без павильона, не в списке поставщиков): **27**
- Поставщиков в каталоге всего (вместе с демо-владельцами демо-товаров): **929**; без товаров: 922
- Товаров в каталоге: **19** (из 19 строк)
- Ошибок (строка пропущена): **1**; предупреждений (строка принята, поле поправлено): **1079**; информационных записей: 488

## Источники

- data/suppliers.csv: 1494 строк
- (демо) data/demo/suppliers.csv: 8 строк
- (демо) data/demo/products.csv: 19 строк

## Рынки (видимые реальные поставщики; один поставщик может быть на нескольких рынках)

| Рынок | Поставщиков |
|---|---|
| Садовод | 682 |
| ТЯК | 138 |
| Южные ворота | 102 |

### Неизвестные варианты названий рынков (нет в MARKET_ALIASES в js/config.js)

Нет — все названия распознаны.

### Значения verified

Кроме «да»/«нет» встретились (обработаны как «нет» → скрыты «до проверки»):
- «да,да,да,нет» — 1
- «да,да» — 59
- «да,да,да,да,да,да» — 2
- «да,да,да» — 19
- «да,да,да,да» — 9
- «да,да,да,да,да,да,да» — 1
- «да,да,нет» — 2
- «да,нет» — 3
- «да,да,да,да,да» — 1
- «нет,нет» — 1

## Типы проверки (среди verified=да, до склейки)

Главный признак — новые пометки `verified: tg-пост <дата> (канал точки|витрина @канал)` и `verified: каталог <дата>`. Старые фразы («Последний пост в превью», «Карточка sadovodbazar.ru…») — запасное правило, только если новой пометки нет. «открывается_и_живой» стоит у всех проверенных и тип не отличает.

| Тип | Признак в notes | Среди verified=да (строки) | На витрине (карточки после склейки и скрытия) |
|---|---|---:|---:|
| Активен в Telegram | verified: tg-пост … (канал точки) | 265 | 239 |
| Из каталога рынка | verified: каталог … | 529 | 380 |
| Найден в общей витрине | verified: tg-пост … (витрина @канал) | 302 | 302 |
| Не определён | нет новой пометки и нет запасной фразы | 0 | 0 |

Строк, где тип не определился: **0**.

Строк с противоречащими пометками типа: **0**.

Ожидание Координатора по строкам verified=да: telegram ≈ 265, showcase ≈ 302, catalog ≈ 529. На витрине цифры другие: склейка берёт лучший тип группы, контрафакт и полезные каналы уходят из списка поставщиков.

## Место и канал

Фразы (без учёта регистра):
- «место уточняйте»: **источники расходятся** (адрес в описании канала не совпал с CSV, павильон не меняли).
- «канал может быть другой точки»: **Указанный Telegram, похоже, принадлежит другой точке**. Отдельная пометка, серьёзнее расхождения адреса.

| Флаг | Во всём CSV | Среди verified=да | На витрине |
|---|---:|---:|---:|
| Место уточняйте | 105 | 89 | 88 |
| Канал может быть другой точки | 46 | 37 | 37 |

## Не склеивать по павильону

Запись не участвует в склейке market+pavilion и становится отдельной карточкой со своим id и плашкой «место уточняйте», если в notes есть «не склеивать по павильону» **или** адрес грубый: в pavilion есть «не указан» / «не уточнён», либо указаны только корпус или линия без номера места. Пустой pavilion по-прежнему уходит в «Полезные каналы рынка», а не в карточки поставщиков. Точные места вроде «Линия 27 · пав. 10» или «2В-104» склеиваются как раньше.

- Всего исключено из склейки (есть павильон): **43**, на витрине: **35**
- Из них по пометке в notes: **31**
- Сверх пометок (новое правило по тексту pavilion): **12**
- Групп склейки, разобранных новым правилом: **2**

## Склейка точек (рынок + павильон)

Записи с одним нормализованным рынком и павильоном склеиваются в одну карточку, кроме помеченных «не склеивать по павильону». Тип проверки — лучший в группе (telegram, затем catalog, затем showcase). Если хотя бы одна строка группы контрафактная или в ручном списке скрытых — скрывается вся точка.

- Групп (2+ строк на одно место): **98**
- Строк в этих группах: **253**
- Итоговых склеенных карточек: **98**

Примеры:

- `stall-sadovod-l-30-p-61` — Садовод, Линия 30 · пав. 61: "ELSA" Мужская обувь Оптом | ТК Садовод 30-61, Новогодние товары | Новый Год 30-61 | ТК Садовод, ТапОК в ТК Садовод 30-61 | Домашние Тапочки ОПТ, “ELSA” Штучная Обувь | ТК Садовод 30-61 (4 строк, тип telegram)
- `stall-sadovod-k-a-p-2g-30` — Садовод, Корпус А · пав. 2Г-30: Tkhi Khyong Fam, ДОМАШНЯЯ ОДЕЖДА МИР 2Г-30 корпус А (2 строк, тип telegram)
- `stall-sadovod-l-27-p-10` — Садовод, Линия 27 · пав. 10: Топ-Топ, женская обувь штучно! 27-10 ТК САДОВОД, Шапки штучно 27-10, 27-10 ЖЕНСКАЯ И МУЖСКАЯ ШАПКИ КОМПЛЕКТ + ТРОЙКА, ЖЕНСКАЯ ШАПКИ ШТУЧНО ТК САДОВОД, Шапки Бини берет Финка Штучно тк садовод 27-10, Obidzhon Makhamadiev (6 строк, тип telegram)
- `stall-sadovod-l-30-p-89` — Садовод, Линия 30 · пав. 89: 1000 мелочей, Tv-товары 30-89, ТК"Садовод" 30-89 Магазин для вашего дома (2 строк, тип catalog)
- `stall-sadovod-l-24-p-30` — Садовод, Линия 24 · пав. 30: ТК Садовод "ABROIL" 24-30, Яркий стиль | Садовод 24-30 (2 строк, тип catalog)

## Контрафакт в notes

Найдено **карточек** с корнем «контрафакт» в notes хотя бы одной строки группы: **14**. Вся точка скрыта, даже при verified=да у части строк.

| Поставщик | канал | Причина в отчёте скрытия | Ещё и в ручном списке |
|---|---|---|---|
| ru_shop35 (@opt_1515) | opt_1515 | контрафакт | нет |
| StylePeace / Обувь оптом (ТК Садовод 27-10) | obuvmoskvaopt | контрафакт | нет |
| ОБУВЬ САДОВОД Ст4-83 | st483cross | контрафакт | нет |
| Paolo Mark Люблино | paolomark_lublino | риск контрафакта: чужие бренды, 1:1 | да |
| KOLOBOK / товары из Китая | kolobok_opt | риск контрафакта: чужие бренды, 1:1 | да |
| KAMILI / Женская одежда / Садовод КБ 1Б-44/46 | vogue1820 | контрафакт | нет |
| Сумки Женские 23 линия 13 павильон Садовод. | sumkisadovod29 | контрафакт | нет |
| Поставщик обуви и сумок Love Brand СТ 3-17 | obuv_likebrand | контрафакт | нет |
| Поставщик кроссовок СТ7-128 | krossovki_luxee | контрафакт | нет |
| «Шик и Тренд» - магазин женской одежды премиального качества Линия 14, павильон 15 | shik_trend | контрафакт | нет |
| Поставщик мужской одежды Элегант 22-126-128 | sadovod_22_126_128 | контрафакт | нет |
| Поставщик модных сумок и чемоданов премиум-качества линия 23, павильон 45 | luxkelly_shop | контрафакт | нет |
| Люкс копия часов |  | контрафакт | нет |
| SADOVODBAZA.RU / интернет-магазин/витрина | sadovodbaza | контрафакт | нет |

## Скрытые поставщики

| Поставщик | id | Причина | Способ |
|---|---|---|---|
| ru_shop35 (@opt_1515) | opt_1515 | контрафакт | контрафакт в notes |
| Поставщик 1000 мелочей Самовывоз юж ворота, вход 12 | postavschik-1000-melochey-samovyvoz-yuzh-vorota-vhod-12-yuzhnye-vorota-vhod-12-samovyvoz-pavilon-ne-ukazan | до проверки | verified |
| Точка 45 конструкторов за 298 000 ₽ — ! (пост официального канала) | tochka-45-konstruktorov-za-298-000-post-oficialnogo-kanala-yuzhnye-vorota-pavilon-ne-ukazan | до проверки | verified |
| Точка 20 стволов за 28 300 ₽ — ! (пост официального канала) | tochka-20-stvolov-za-28-300-post-oficialnogo-kanala-yuzhnye-vorota-pavilon-ne-ukazan | до проверки | verified |
| Точка уже завтра 23 апреля пройдет бесплатная экскурсия по (пост официального канала) | tochka-uzhe-zavtra-23-aprelya-proydet-besplatnaya-ekskursiya-po-post-oficialnogo-kanala-tyak-pavilon-ne-ukazan | до проверки | verified |
| Точка Линии 16, 22 (пост официального канала) | tochka-linii-16-22-post-oficialnogo-kanala-yuzhnye-vorota-linii-16-22-pavilony-ne-ukazany | до проверки | verified |
| Точка Линии 3, 19 (пост официального канала) | tochka-linii-3-19-post-oficialnogo-kanala-yuzhnye-vorota-linii-3-19-pavilony-ne-ukazany | до проверки | verified |
| Точка Линии 7, 25 (пост официального канала) | tochka-linii-7-25-post-oficialnogo-kanala-yuzhnye-vorota-linii-7-25-pavilony-ne-ukazany | до проверки | verified |
| ТЯК «Москва»: поддержка (официальный чат) | optmoskva_chat | до проверки | verified |
| StylePeace / Обувь оптом (ТК Садовод 27-10) | obuvmoskvaopt | контрафакт | контрафакт в notes |
| SOPHIA SHOP (чат точки) | olim_b2g85 | до проверки | verified |
| ОБУВЬ САДОВОД Ст4-83 | st483cross | контрафакт | контрафакт в notes |
| Sadovod 21-21 / корейская одежда | sadovod2121 | до проверки | verified |
| Paolo Mark Люблино | paolomark_lublino | риск контрафакта: чужие бренды, 1:1 | ручной список |
| KOLOBOK / товары из Китая | kolobok_opt | риск контрафакта: чужие бренды, 1:1 | ручной список |
| «ТЯК Москва» 2М-73 (чат точки) | optbaaridinov | до проверки | verified |
| Поставщик детской и подростковой одежды (ТЯК 2Д-79) | postavschik-detskoy-i-podrostkovoy-odezhdy-tyak-2d-79-tyak-2d-79 | до проверки | verified |
| Южные ворота 22-60 / товары для дома | shopchinatovari | до проверки | verified |
| Поставщик электроники Т20-126-128 | postavschik-elektroniki-t20-126-128-yuzhnye-vorota-t20-126-128 | до проверки | verified |
| Поставщик инструментов Ф22-107 | postavschik-instrumentov-f22-107-yuzhnye-vorota-f22-107 | до проверки | verified |
| Поставщик хозтоваров К11-110 / Л12-111-113 | postavschik-hoztovarov-k11-110-l12-111-113-yuzhnye-vorota-k11-110-l12-111-113 | до проверки | verified |
| Поставщик электроники Н15-81 | postavschik-elektroniki-n15-81-yuzhnye-vorota-n15-81 | до проверки | verified |
| ОТХ / магазин инструментов | oth-magazin-instrumentov-yuzhnye-vorota-liniya-a1-pav-73-76 | до проверки | verified |
| Arciv / магазин инструментов / сварка | arciv-magazin-instrumentov-svarka-yuzhnye-vorota-liniya-a1-pav-65 | до проверки | verified |
| Магазин электротранспорта и запчастей | magazin-elektrotransporta-i-zapchastey-yuzhnye-vorota-liniya-s19-pav-113-117 | до проверки | verified |
| CHUKIEN | chukienct673 | до проверки | verified |
| Дом Текстиля Постельное белье 2в-47 К. А | farhod2002adbunazarov | до проверки | verified |
| 28-20 МИР ИГРУШЕК ПО НИЗКИМ ЦЕНАМ | igrushki37 | до проверки | verified |
| Fashion Team / Садовод 2Д-79 корпус Б | sadovod_2d_79 | до проверки | verified |
| KAMILI / Женская одежда / Садовод КБ 1Б-44/46 | vogue1820 | контрафакт | контрафакт в notes |
| ТЕКСТИЛЬ ОПТОМ РЫНОК САДОВОД | whatsapp | до проверки | verified |
| Садовод игрушки 30-99 | kamarovvvv | до проверки | verified |
| Садовод Посуда Корпус 1 (Дракон сити) 1В 32-34 | sadovod_posuda_8_14 | до проверки | verified |
| Женская одежда Рынок Садовод К Б 2г-21 | hikmat021 | до проверки | verified |
| Парфюмерия ТК Садовод | vapeshopsadavod | до проверки | verified |
| Женская Luxe обувь / Садовод 26-24(Юсиф) | yusif1145 | до проверки | verified |
| 2Д-24 корпус А Спортивные Костюмы Садовод | pricevroznictsu | до проверки | verified |
| Женская одежда Садовод 24 108 | sadovod24108 | до проверки | verified |
| Fira.sadovod | muhammadfirfir | до проверки | verified |
| ЭЛЕКТРОНИКА САДАВОД ТЦ КОРПУС Б 2 ЭТАЖ РЯД Г100 | opt_elektronika | до проверки | verified |
| Сумки Женские 23 линия 13 павильон Садовод. | sumkisadovod29 | контрафакт | контрафакт в notes |
| ♛ Женские_Головные Уборы LUX ♛ | kepki_bezbolki | до проверки | verified |
| Женский Стиль / ТК Садовод 24-35 | stall-sadovod-l-24-p-35 | до проверки | verified |
| Парфюм люкс Садовод | parfumsadovod2 | до проверки | verified |
| 𝐙𝐀𝐑𝐈𝐍𝐀-𝐅𝐀𝐒𝐇𝐈𝐎𝐍 / 2Г-68 КОРПУС-Б | zarina2299 | до проверки | verified |
| Мужская и женская обувь САДОВОД 27-84 | obuvmannn | до проверки | verified |
| STEPP обувь штучно 28-58 | obuv2858 | до проверки | verified |
| Zhakhongir Kuganov | sadovod61odejda | до проверки | verified |
| Fazliddin Yusupov | yusuf | до проверки | verified |
| Рыбконтора | rybkontora_bot | до проверки | verified |
| Поставщик обуви и сумок Love Brand СТ 3-17 | obuv_likebrand | контрафакт | контрафакт в notes |
| Поставщик кроссовок СТ7-128 | krossovki_luxee | контрафакт | контрафакт в notes |
| «Шик и Тренд» - магазин женской одежды премиального качества Линия 14, павильон 15 | shik_trend | контрафакт | контрафакт в notes |
| Поставщик мужской одежды Элегант 22-126-128 | sadovod_22_126_128 | контрафакт | контрафакт в notes |
| Поставщик модных сумок и чемоданов премиум-качества линия 23, павильон 45 | luxkelly_shop | контрафакт | контрафакт в notes |
| Поставщик парфюмерии FK-PARFUM Корпус Б, 2Д-23 | postavschik-parfyumerii-fk-parfum-korpus-b-2d-23-sadovod-korpus-b-pav-2d-23 | до проверки | verified |
| Поставщик бытовой техники и телефонных аксессуаров С19-26 | postavschik-bytovoy-tehniki-i-telefonnyh-aksessuarov-s19-26-yuzhnye-vorota-s19-26 | до проверки | verified |
| Поставщик бытовой техники Ж8-3-5-7-9 | postavschik-bytovoy-tehniki-zh8-3-5-7-9-yuzhnye-vorota-zh8-3-5-7-9 | до проверки | verified |
| Поставщик мужской одежды Б-36 | cost_storee | до проверки | verified |
| Поставщик женских джинс 2Е-17 | postavschik-zhenskih-dzhins-2e-17-tyak-2e-17 | до проверки | verified |
| Поставщик игрушек И10-120-122-123и | postavschik-igrushek-i10-120-122-123i-yuzhnye-vorota-i10-120-122-123i | до проверки | verified |
| Поставщик пижам Склад 2д-23 | postavschik-pizham-sklad-2d-23-tyak-sklad-2d-23 | до проверки | verified |
| Эксклюзивная женская одежда премиум-качества на каждый день и на выход Корпус Б, 2в-52,54 | eksklyuzivnaya-zhenskaya-odezhda-premium-kachestva-na-kazhdyy-den-i-na-vyhod-korpus-b-2v-52-54-sadovod-korpus-b-pav-2v-52-54 | до проверки | verified |
| Точка Л 39–43 (пост официального канала) | tochka-l-39-43-post-oficialnogo-kanala-tyak-l-39-43 | до проверки | verified |
| Поставщик игрушек з9-119-129 | postavschik-igrushek-z9-119-129-tyak-z9-119-129 | до проверки | verified |
| Поставщик женских джинс 2Е-22 | postavschik-zhenskih-dzhins-2e-22-tyak-2e-22 | до проверки | verified |
| Точка 2 линия-18 (пост официального канала) | tochka-2-liniya-18-post-oficialnogo-kanala-tyak-liniya-2-mesto-18 | до проверки | verified |
| Точка Линия 26 — павильоны 67, 68 (пост официального канала) | tochka-liniya-26-pavilony-67-68-post-oficialnogo-kanala-yuzhnye-vorota-liniya-26-pav-67-68 | до проверки | verified |
| Точка Линия 14 — павильон 96 (пост официального канала) | tochka-liniya-14-pavilon-96-post-oficialnogo-kanala-yuzhnye-vorota-liniya-14-pav-96 | до проверки | verified |
| Поставщик игрушек И10-93 | postavschik-igrushek-i10-93-yuzhnye-vorota-i10-93 | до проверки | verified |
| Поставщик женской одежды з-23 | postavschik-zhenskoy-odezhdy-z-23-tyak-z-23 | до проверки | verified |
| Поставщик TV-SHOP товаров И10-68 | postavschik-tv-shop-tovarov-i10-68-yuzhnye-vorota-i10-68 | до проверки | verified |
| Поставщик канцтоваров И10-65-67-69 | postavschik-kanctovarov-i10-65-67-69-yuzhnye-vorota-i10-65-67-69 | до проверки | verified |
| Поставщик электроники О16-31 | postavschik-elektroniki-o16-31-yuzhnye-vorota-o16-31 | до проверки | verified |
| Поставщик женская одежды з-13 | postavschik-zhenskaya-odezhdy-z-13-tyak-z-13 | до проверки | verified |
| Точка Линия 26 — павильоны 65,66 (пост официального канала) | tochka-liniya-26-pavilony-65-66-post-oficialnogo-kanala-yuzhnye-vorota-liniya-26-pav-65-66 | до проверки | verified |
| Поставщик товаров для рукоделия О16-93о | annaaa8633 | до проверки | verified |
| Поставщик мужской и женской одежды з-1а | postavschik-muzhskoy-i-zhenskoy-odezhdy-z-1a-tyak-z-1a | до проверки | verified |
| Точка Г-127 (пост официального канала) | tochka-g-127-post-oficialnogo-kanala-tyak-g-127 | до проверки | verified |
| Точка Линия 14 — павильон 65 (пост официального канала) | tochka-liniya-14-pavilon-65-post-oficialnogo-kanala-yuzhnye-vorota-liniya-14-pav-65 | до проверки | verified |
| Поставщик обуви 2Н-7 | postavschik-obuvi-2n-7-tyak-2n-7 | до проверки | verified |
| Поставщик обуви 2Н-41 | postavschik-obuvi-2n-41-tyak-2n-41 | до проверки | verified |
| Поставщик кроссовок М-61 | postavschik-krossovok-m-61-tyak-m-61 | до проверки | verified |
| Поставщик TV-SHOP товаров Линия К11 павильон 112-113к | postavschik-tv-shop-tovarov-liniya-k11-pavilon-112-113k-yuzhnye-vorota-liniya-k11-pav-112-113k | до проверки | verified |
| Поставщик джинсов 2Е-54-56 | postavschik-dzhinsov-2e-54-56-tyak-2e-54-56 | до проверки | verified |
| Поставщик купальников Б-112 | postavschik-kupalnikov-b-112-tyak-b-112 | до проверки | verified |
| Поставщик TV-SHOP товаров К11-79-87 | postavschik-tv-shop-tovarov-k11-79-87-yuzhnye-vorota-k11-79-87 | до проверки | verified |
| Точка Линия 14 — павильон 93 (пост официального канала) | tochka-liniya-14-pavilon-93-post-oficialnogo-kanala-yuzhnye-vorota-liniya-14-pav-93 | до проверки | verified |
| Поставщик TV-SHOP товаров К11-83к | postavschik-tv-shop-tovarov-k11-83k-yuzhnye-vorota-k11-83k | до проверки | verified |
| Поставщик купальников Б-108 | postavschik-kupalnikov-b-108-tyak-b-108 | до проверки | verified |
| Поставщик мебельной фурнитуры К11-73-75 | postavschik-mebelnoy-furnitury-k11-73-75-yuzhnye-vorota-k11-73-75 | до проверки | verified |
| Поставщик купальников Б-104 | postavschik-kupalnikov-b-104-tyak-b-104 | до проверки | verified |
| Поставщик товаров для маникюра 25-81 | postavschik-tovarov-dlya-manikyura-25-81-yuzhnye-vorota-25-81 | до проверки | verified |
| Поставщик головных уборов 2К-79 | postavschik-golovnyh-uborov-2k-79-tyak-2k-79 | до проверки | verified |
| Поставщик головных уборов 2К-69-71 | postavschik-golovnyh-uborov-2k-69-71-tyak-2k-69-71 | до проверки | verified |
| Поставщик мужской одежды 2Е-84 | postavschik-muzhskoy-odezhdy-2e-84-tyak-2e-84 | до проверки | verified |
| Поставщик спортивных товаров С19-1-3-5 | postavschik-sportivnyh-tovarov-s19-1-3-5-yuzhnye-vorota-s19-1-3-5 | до проверки | verified |
| Поставщик игрушек Е7-116, 23а-9 | postavschik-igrushek-e7-116-23a-9-yuzhnye-vorota-e7-116-23a-9 | до проверки | verified |
| Поставщик детской, подростковой обуви М-79 | postavschik-detskoy-podrostkovoy-obuvi-m-79-tyak-m-79 | до проверки | verified |
| Поставщик детской обуви М-83 | postavschik-detskoy-obuvi-m-83-tyak-m-83 | до проверки | verified |
| Поставщик 1000 мелочей Е7-125-127 | postavschik-1000-melochey-e7-125-127-yuzhnye-vorota-e7-125-127 | до проверки | verified |
| Поставщик джинсов 2Е-86 | postavschik-dzhinsov-2e-86-tyak-2e-86 | до проверки | verified |
| Поставщик мужской одежды 2Е-126 | postavschik-muzhskoy-odezhdy-2e-126-tyak-2e-126 | до проверки | verified |
| Поставщик заколок 39-96 | postavschik-zakolok-39-96-yuzhnye-vorota-39-96 | до проверки | verified |
| Поставщик аксессуаров для волос И10-85-87-89 | postavschik-aksessuarov-dlya-volos-i10-85-87-89-yuzhnye-vorota-i10-85-87-89 | до проверки | verified |
| Поставщик женской и мужской одежды 2Е-132 | postavschik-zhenskoy-i-muzhskoy-odezhdy-2e-132-tyak-2e-132 | до проверки | verified |
| Поставщик обуви 2Г-41; 2В-42 | postavschik-obuvi-2g-41-2v-42-tyak-2g-41-2v-42 | до проверки | verified |
| Поставщик подростковой одежды 2Ж-117 | postavschik-podrostkovoy-odezhdy-2zh-117-tyak-2zh-117 | до проверки | verified |
| Поставщик женских джинс 2Ж-121 | postavschik-zhenskih-dzhins-2zh-121-tyak-2zh-121 | до проверки | verified |
| Точка Линия 8 — павильоны 2-3 (пост официального канала) | tochka-liniya-8-pavilony-2-3-post-oficialnogo-kanala-yuzhnye-vorota-liniya-8-pav-2-3 | до проверки | verified |
| Поставщик мужской обуви 2Н-52 | postavschik-muzhskoy-obuvi-2n-52-tyak-2n-52 | до проверки | verified |
| Поставщик товаров для дома 26-107-108-109 | postavschik-tovarov-dlya-doma-26-107-108-109-yuzhnye-vorota-26-107-108-109 | до проверки | verified |
| Поставщик брюк 2П-50-52 | postavschik-bryuk-2p-50-52-tyak-2p-50-52 | до проверки | verified |
| Поставщик детской одежды 2П-92 | postavschik-detskoy-odezhdy-2p-92-tyak-2p-92 | до проверки | verified |
| Поставщик хозтоваров Т20-16-18-20 | postavschik-hoztovarov-t20-16-18-20-yuzhnye-vorota-t20-16-18-20 | до проверки | verified |
| Поставщик электроники Т20- 55-57 | postavschik-elektroniki-t20-55-57-yuzhnye-vorota-t20-55-57 | до проверки | verified |
| Поставщик носков 2П-98 | postavschik-noskov-2p-98-tyak-2p-98 | до проверки | verified |
| Точка Линия 5 — павильон 85 (пост официального канала) | tochka-liniya-5-pavilon-85-post-oficialnogo-kanala-yuzhnye-vorota-liniya-5-pav-85 | до проверки | verified |
| Поставщик TV-SHOP товаров Т20-71-73-75 | postavschik-tv-shop-tovarov-t20-71-73-75-yuzhnye-vorota-t20-71-73-75 | до проверки | verified |
| Поставщик носков 2П-99 | postavschik-noskov-2p-99-tyak-2p-99 | до проверки | verified |
| Поставщик кроссовок М-106 | postavschik-krossovok-m-106-tyak-m-106 | до проверки | verified |
| Поставщик обуви М-105 | postavschik-obuvi-m-105-tyak-m-105 | до проверки | verified |
| Поставщик обуви М-119 | postavschik-obuvi-m-119-tyak-m-119 | до проверки | verified |
| Поставщик сантехники 16-98-100 | gocowy_l16_p100 | до проверки | verified |
| Поставщик товаров для детей Н16-83-88 | smallbaby8888 | до проверки | verified |
| Поставщик сантехники о16-85 | postavschik-santehniki-o16-85-yuzhnye-vorota-o16-85 | до проверки | verified |
| Точка Линия 5 — павильоны 67-69 (пост официального канала) | tochka-liniya-5-pavilony-67-69-post-oficialnogo-kanala-yuzhnye-vorota-liniya-5-pav-67-69 | до проверки | verified |
| Поставщик инструментов О16-71, 73, 75, 112, 113 | postavschik-instrumentov-o16-71-73-75-112-113-yuzhnye-vorota-o16-71-73-75-112-113 | до проверки | verified |
| Поставщик бассейнов , матрасов Е7-38 | inayat_11 | до проверки | verified |
| Поставщик детской одежды 2Д-27 | postavschik-detskoy-odezhdy-2d-27-tyak-2d-27 | до проверки | verified |
| Поставщик детской и подростковой одежды 2Д-19 | postavschik-detskoy-i-podrostkovoy-odezhdy-2d-19-tyak-2d-19 | до проверки | verified |
| Поставщик детской одежды 2Д-13 | postavschik-detskoy-odezhdy-2d-13-tyak-2d-13 | до проверки | verified |
| Точка Линия 8 — павильон 128 (пост официального канала) | tochka-liniya-8-pavilon-128-post-oficialnogo-kanala-yuzhnye-vorota-liniya-8-pav-128 | до проверки | verified |
| Поставщик детской одежды 2Д-9 | postavschik-detskoy-odezhdy-2d-9-tyak-2d-9 | до проверки | verified |
| Точка Линия 5 — павильон 89 (пост официального канала) | tochka-liniya-5-pavilon-89-post-oficialnogo-kanala-yuzhnye-vorota-liniya-5-pav-89 | до проверки | verified |
| Поставщик мужской обуви 2Н-37 | postavschik-muzhskoy-obuvi-2n-37-tyak-2n-37 | до проверки | verified |
| Поставщик TV-SHOP товаров Н15-126,128 | yoshootr | до проверки | verified |
| Поставщик обуви 2Н-29 | postavschik-obuvi-2n-29-tyak-2n-29 | до проверки | verified |
| Точка Линия 8 — павильон 68 (пост официального канала) | tochka-liniya-8-pavilon-68-post-oficialnogo-kanala-yuzhnye-vorota-liniya-8-pav-68 | до проверки | verified |
| Поставщик игрушки для детей Ж8-3ж-6 | postavschik-igrushki-dlya-detey-zh8-3zh-6-yuzhnye-vorota-zh8-3zh-6 | до проверки | verified |
| Поставщик солнцезащитных очков 2Л-64 | postavschik-solncezaschitnyh-ochkov-2l-64-tyak-2l-64 | до проверки | verified |
| Точка Линия 7 — павильон 120 (пост официального канала) | tochka-liniya-7-pavilon-120-post-oficialnogo-kanala-yuzhnye-vorota-liniya-7-pav-120 | до проверки | verified |
| Точка Линия 8 — павильон 73ж (пост официального канала) | tochka-liniya-8-pavilon-73zh-post-oficialnogo-kanala-yuzhnye-vorota-liniya-8-pav-73zh | до проверки | verified |
| Поставщик солнцезащитных очков 2Л-74 | postavschik-solncezaschitnyh-ochkov-2l-74-tyak-2l-74 | до проверки | verified |
| Поставщик товаров для дома Л17- 90-92-93 | postavschik-tovarov-dlya-doma-l17-90-92-93-yuzhnye-vorota-l17-90-92-93 | до проверки | verified |
| Поставщик головных уборов 2К-48 | postavschik-golovnyh-uborov-2k-48-tyak-2k-48 | до проверки | verified |
| Поставщик головных уборов 2К-24 | postavschik-golovnyh-uborov-2k-24-tyak-2k-24 | до проверки | verified |
| Поставщик головных уборов 2К-54 | postavschik-golovnyh-uborov-2k-54-tyak-2k-54 | до проверки | verified |
| Точка Линия 26 — павильон 62-63 (пост официального канала) | tochka-liniya-26-pavilon-62-63-post-oficialnogo-kanala-yuzhnye-vorota-liniya-26-pav-62-63 | до проверки | verified |
| Поставщик головных уборов 2К-67 | postavschik-golovnyh-uborov-2k-67-tyak-2k-67 | до проверки | verified |
| Поставщик товаров для отдыха 2К-57,59 | postavschik-tovarov-dlya-otdyha-2k-57-59-tyak-2k-57-59 | до проверки | verified |
| Точка Линия 5 — павильон 75 (пост официального канала) | tochka-liniya-5-pavilon-75-post-oficialnogo-kanala-yuzhnye-vorota-liniya-5-pav-75 | до проверки | verified |
| Поставщик головных уборов 2К-49 | postavschik-golovnyh-uborov-2k-49-tyak-2k-49 | до проверки | verified |
| Поставщик головных уборов 2К-45,47 | postavschik-golovnyh-uborov-2k-45-47-tyak-2k-45-47 | до проверки | verified |
| Поставщик головных уборов 2К-23, 25, 27, 33 | postavschik-golovnyh-uborov-2k-23-25-27-33-tyak-2k-23-25-27-33 | до проверки | verified |
| Точка Г-54 (пост официального канала) | tochka-g-54-post-oficialnogo-kanala-tyak-g-54 | до проверки | verified |
| Поставщик хозтоваров И10-51-53 | postavschik-hoztovarov-i10-51-53-yuzhnye-vorota-i10-51-53 | до проверки | verified |
| Поставщик аксессуаров для волос И10-55-57 | postavschik-aksessuarov-dlya-volos-i10-55-57-yuzhnye-vorota-i10-55-57 | до проверки | verified |
| Поставщик обуви 2з-82, 2з-11 | postavschik-obuvi-2z-82-2z-11-tyak-2z-82-2z-11 | до проверки | verified |
| Точка Линия 12 — павильоны 103л-106-108 (пост официального канала) | tochka-liniya-12-pavilony-103l-106-108-post-oficialnogo-kanala-yuzhnye-vorota-liniya-12-pav-103l-106-108 | до проверки | verified |
| Поставщик игрушек И10-90-92 | postavschik-igrushek-i10-90-92-tyak-i10-90-92 | до проверки | verified |
| Поставщик детской и подростковой одежды 2Д-33 | postavschik-detskoy-i-podrostkovoy-odezhdy-2d-33-tyak-2d-33 | до проверки | verified |
| Точка Линия 5 — павильон 72 (пост официального канала) | tochka-liniya-5-pavilon-72-post-oficialnogo-kanala-yuzhnye-vorota-liniya-5-pav-72 | до проверки | verified |
| Поставщик товаров для дома И10-101-103-105 | postavschik-tovarov-dlya-doma-i10-101-103-105-yuzhnye-vorota-i10-101-103-105 | до проверки | verified |
| Поставщик женских джинс 2Ж-73 | postavschik-zhenskih-dzhins-2zh-73-tyak-2zh-73 | до проверки | verified |
| Точка 2-З-90 (пост официального канала) | tochka-2-z-90-post-oficialnogo-kanala-tyak-2-z-90 | до проверки | verified |
| Поставщик мужских и женских джинс 2Ж-79 | postavschik-muzhskih-i-zhenskih-dzhins-2zh-79-tyak-2zh-79 | до проверки | verified |
| Поставщик аксессуаров для волос И10-109 | postavschik-aksessuarov-dlya-volos-i10-109-yuzhnye-vorota-i10-109 | до проверки | verified |
| Точка Линия 12 — павильон 69 (пост официального канала) | tochka-liniya-12-pavilon-69-post-oficialnogo-kanala-yuzhnye-vorota-liniya-12-pav-69 | до проверки | verified |
| Поставщик джинс 2Ж-109 | postavschik-dzhins-2zh-109-tyak-2zh-109 | до проверки | verified |
| Поставщик женских джинс 2Ж-113 | postavschik-zhenskih-dzhins-2zh-113-tyak-2zh-113 | до проверки | verified |
| Поставщик штанов 1у-19 | postavschik-shtanov-1u-19-tyak-1u-19 | до проверки | verified |
| Поставщик камуфляжной одежды 1У-22 | postavschik-kamuflyazhnoy-odezhdy-1u-22-tyak-1u-22 | до проверки | verified |
| Точка Линия 8 — павильон 97 (пост официального канала) | big1size | до проверки | verified |
| Поставщик женской одежды 1-16 | postavschik-zhenskoy-odezhdy-1-16-tyak-1-16 | до проверки | verified |
| Точка 2Н-2-20 (пост официального канала) | tochka-2n-2-20-post-oficialnogo-kanala-tyak-2n-2-20 | до проверки | verified |
| Поставщик фурнитуры Ф22-71 | postavschik-furnitury-f22-71-yuzhnye-vorota-f22-71 | до проверки | verified |
| Поставщик женской одежды Ж-80 | postavschik-zhenskoy-odezhdy-zh-80-tyak-zh-80 | до проверки | verified |
| Поставщик кухонных принадлежностей, бытовых товаров линия Ф22 павильон 87-89 | postavschik-kuhonnyh-prinadlezhnostey-bytovyh-tovarov-liniya-f22-pavilon-87-89-yuzhnye-vorota-liniya-f22-pav-87-89 | до проверки | verified |
| Поставщик детской одежды 2Д-71 | postavschik-detskoy-odezhdy-2d-71-tyak-2d-71 | до проверки | verified |
| Поставщик детской и подростковой одежды 2Д-69 | postavschik-detskoy-i-podrostkovoy-odezhdy-2d-69-tyak-2d-69 | до проверки | verified |
| Поставщик обуви Р-85 | postavschik-obuvi-r-85-tyak-r-85 | до проверки | verified |
| Поставщик верхней одежды 2Д-67 | postavschik-verhney-odezhdy-2d-67-tyak-2d-67 | до проверки | verified |
| Поставщик женской одежды 2Г-55 | postavschik-zhenskoy-odezhdy-2g-55-tyak-2g-55 | до проверки | verified |
| Поставщик обуви Р-87 | postavschik-obuvi-r-87-tyak-r-87 | до проверки | verified |
| Поставщик инструментов Н15-115 | ismailkgz | до проверки | verified |
| Поставщик обуви Р-89, П-90 | postavschik-obuvi-r-89-p-90-tyak-r-89-p-90 | до проверки | verified |
| Поставщик обуви Р-95 | postavschik-obuvi-r-95-tyak-r-95 | до проверки | verified |
| Поставщик инструментов У21-118 Ф22-119 | sparkluxmo | до проверки | verified |
| Поставщик платков 2Л-46 | postavschik-platkov-2l-46-tyak-2l-46 | до проверки | verified |
| Поставщик верхней женской одежды 1-37 | postavschik-verhney-zhenskoy-odezhdy-1-37-tyak-1-37 | до проверки | verified |
| Поставщик мужских джинс 2Ж-129 | postavschik-muzhskih-dzhins-2zh-129-tyak-2zh-129 | до проверки | verified |
| Поставщик брюк, джинс 2Ж-99 | postavschik-bryuk-dzhins-2zh-99-tyak-2zh-99 | до проверки | verified |
| Точка К-95 (пост официального канала) | tochka-k-95-post-oficialnogo-kanala-tyak-k-95 | до проверки | verified |
| Поставщик обуви 2М-8 | postavschik-obuvi-2m-8-tyak-2m-8 | до проверки | verified |
| Поставщик женской, мужской обуви 2М-2 | postavschik-zhenskoy-muzhskoy-obuvi-2m-2-tyak-2m-2 | до проверки | verified |
| Поставщик носков 2Р-66-68-70 | postavschik-noskov-2r-66-68-70-tyak-2r-66-68-70 | до проверки | verified |
| Поставщик аксессуаров для телефонов Т20-76-78 | brauffenea | до проверки | verified |
| Поставщик обуви Н-66 | postavschik-obuvi-n-66-tyak-n-66 | до проверки | verified |
| Поставщик женской обуви Н-62 | postavschik-zhenskoy-obuvi-n-62-tyak-n-62 | до проверки | verified |
| Поставщик обуви Н-59 | postavschik-obuvi-n-59-tyak-n-59 | до проверки | verified |
| Точка А-02 (строение №3) (пост официального канала) | tochka-a-02-stroenie-3-post-oficialnogo-kanala-tyak-a-02-stroenie-3 | до проверки | verified |
| Поставщик обуви Н-57 | postavschik-obuvi-n-57-tyak-n-57 | до проверки | verified |
| Поставщик обуви Н -46 | postavschik-obuvi-n-46-tyak-n-46 | до проверки | verified |
| Поставщик парфюма СТ-22 3-22 | oasisarabicperfumes | до проверки | verified |
| Поставщик обуви П-48 | postavschik-obuvi-p-48-tyak-p-48 | до проверки | verified |
| Поставщик мужской обуви П-57 | postavschik-muzhskoy-obuvi-p-57-tyak-p-57 | до проверки | verified |
| Поставщик нижнего белья 2А-94 | postavschik-nizhnego-belya-2a-94-tyak-2a-94 | до проверки | verified |
| Поставщик нижнего белья 2А-120 | postavschik-nizhnego-belya-2a-120-tyak-2a-120 | до проверки | verified |
| Поставщик верхней женской одежды 2-4-86 | postavschik-verhney-zhenskoy-odezhdy-2-4-86-tyak-2-4-86 | до проверки | verified |
| Поставщик мужской одежды 2-4-68 | postavschik-muzhskoy-odezhdy-2-4-68-tyak-2-4-68 | до проверки | verified |
| Поставщик носков 2п-107-109 | postavschik-noskov-2p-107-109-tyak-2p-107-109 | до проверки | verified |
| Поставщик фурнитуры 25-172 | postavschik-furnitury-25-172-yuzhnye-vorota-25-172 | до проверки | verified |
| Поставщик женской одежды 2Г-53 | postavschik-zhenskoy-odezhdy-2g-53-tyak-2g-53 | до проверки | verified |
| Поставщик мужской одежды 2П-79 | postavschik-muzhskoy-odezhdy-2p-79-tyak-2p-79 | до проверки | verified |
| Поставщик батутов С19-75 | postavschik-batutov-s19-75-yuzhnye-vorota-s19-75 | до проверки | verified |
| Поставщик женских, мужских и детских трико 2П-72 | postavschik-zhenskih-muzhskih-i-detskih-triko-2p-72-tyak-2p-72 | до проверки | verified |
| Поставщик электротранспорта С19-100 | postavschik-elektrotransporta-s19-100-yuzhnye-vorota-s19-100 | до проверки | verified |
| Поставщик женской одежды 1ст-46-47, Л-21 | postavschik-zhenskoy-odezhdy-1st-46-47-l-21-tyak-1st-46-47-l-21 | до проверки | verified |
| Поставщик хозтоваров Б2-67-69, 25-7 | postavschik-hoztovarov-b2-67-69-25-7-yuzhnye-vorota-b2-67-69-25-7 | до проверки | verified |
| Поставщик женской одежды 1ст-51-52 | postavschik-zhenskoy-odezhdy-1st-51-52-tyak-1st-51-52 | до проверки | verified |
| Поставщик верхней женской одежды 1-49 | postavschik-verhney-zhenskoy-odezhdy-1-49-tyak-1-49 | до проверки | verified |
| Поставщик женской одежды 1-57 | postavschik-zhenskoy-odezhdy-1-57-tyak-1-57 | до проверки | verified |
| Точка 2-Пр-229/2-К-39 (пост официального канала) | tochka-2-pr-229-2-k-39-post-oficialnogo-kanala-tyak-2-pr-229-2-k-39 | до проверки | verified |
| Поставщик товаров для дома Н15-9 | postavschik-tovarov-dlya-doma-n15-9-yuzhnye-vorota-n15-9 | до проверки | verified |
| Поставщик женской одежды 1ст-69 | postavschik-zhenskoy-odezhdy-1st-69-tyak-1st-69 | до проверки | verified |
| Поставщик мужской одежды 1-71-72 | postavschik-muzhskoy-odezhdy-1-71-72-tyak-1-71-72 | до проверки | verified |
| Точка А-110 (пост официального канала) | iconic_mb | до проверки | verified |
| Поставщик сумок: Ruziboy Jumaev Сектор К-104 | optom_sumki_lux_bags | до проверки | verified |
| Поставщик ножниц, мячей Т20-12 | bsprofessioal | до проверки | verified |
| Поставщик обуви П-112-114 | postavschik-obuvi-p-112-114-tyak-p-112-114 | до проверки | verified |
| Точка 2 линия - 93 (пост официального канала) | tochka-2-liniya-93-post-oficialnogo-kanala-tyak-liniya-2-mesto-93 | до проверки | verified |
| Поставщик курток К-25 | postavschik-kurtok-k-25-tyak-k-25 | до проверки | verified |
| Поставщик женской одежды 2В-92 | postavschik-zhenskoy-odezhdy-2v-92-tyak-2v-92 | до проверки | verified |
| Поставщик женской одежды 2В-100 | postavschik-zhenskoy-odezhdy-2v-100-tyak-2v-100 | до проверки | verified |
| Точка 2Г-40/1 (пост официального канала) | tochka-2g-40-1-post-oficialnogo-kanala-tyak-2g-40-1 | до проверки | verified |
| Поставщик обуви П-103 | postavschik-obuvi-p-103-tyak-p-103 | до проверки | verified |
| Поставщик женской одежды 2В-66 | postavschik-zhenskoy-odezhdy-2v-66-tyak-2v-66 | до проверки | verified |
| Поставщик верхней одежды 2В-76-78 | postavschik-verhney-odezhdy-2v-76-78-tyak-2v-76-78 | до проверки | verified |
| Поставщик женской одежды 2В-104 | postavschik-zhenskoy-odezhdy-2v-104-tyak-2v-104 | до проверки | verified |
| Поставщик женской одежды 2В-102 | postavschik-zhenskoy-odezhdy-2v-102-tyak-2v-102 | до проверки | verified |
| Поставщик женской одежды 2В-108 | postavschik-zhenskoy-odezhdy-2v-108-tyak-2v-108 | до проверки | verified |
| Поставщик женской одежды 2В-110 | postavschik-zhenskoy-odezhdy-2v-110-tyak-2v-110 | до проверки | verified |
| Поставщик сумок К-98 | zubayr_k98 | до проверки | verified |
| Поставщик женской одежды 2В-112 | postavschik-zhenskoy-odezhdy-2v-112-tyak-2v-112 | до проверки | verified |
| Поставщик женской одежды 2Г-130 | postavschik-zhenskoy-odezhdy-2g-130-tyak-2g-130 | до проверки | verified |
| Поставщик женской одежды 2Г-132 | postavschik-zhenskoy-odezhdy-2g-132-tyak-2g-132 | до проверки | verified |
| Поставщик женской одежды 2Г-125 | postavschik-zhenskoy-odezhdy-2g-125-tyak-2g-125 | до проверки | verified |
| Поставщик женской одежды 2Г-123 | postavschik-zhenskoy-odezhdy-2g-123-tyak-2g-123 | до проверки | verified |
| Поставщик мужских джинс 2Е-50 | postavschik-muzhskih-dzhins-2e-50-tyak-2e-50 | до проверки | verified |
| Поставщик женских джинс 2Е-33 | postavschik-zhenskih-dzhins-2e-33-tyak-2e-33 | до проверки | verified |
| Поставщик женских джинсов 2Е-29 | postavschik-zhenskih-dzhinsov-2e-29-tyak-2e-29 | до проверки | verified |
| Поставщик головных уборов 2К-22 | postavschik-golovnyh-uborov-2k-22-tyak-2k-22 | до проверки | verified |
| Поставщик женских джинс 2Е-23 | postavschik-zhenskih-dzhins-2e-23-tyak-2e-23 | до проверки | verified |
| Поставщик мужских джинс 2Е-9 | postavschik-muzhskih-dzhins-2e-9-tyak-2e-9 | до проверки | verified |
| Поставщик мужской одежды 2Е-1 | postavschik-muzhskoy-odezhdy-2e-1-tyak-2e-1 | до проверки | verified |
| Поставщик детской обуви 2Н-27 | postavschik-detskoy-obuvi-2n-27-tyak-2n-27 | до проверки | verified |
| Поставщик обуви 2Н-19 | postavschik-obuvi-2n-19-tyak-2n-19 | до проверки | verified |
| Поставщик обуви 2Н-1 | postavschik-obuvi-2n-1-tyak-2n-1 | до проверки | verified |
| Поставщик женских джинсов 2Ж-90 | postavschik-zhenskih-dzhinsov-2zh-90-tyak-2zh-90 | до проверки | verified |
| Поставщик женской одежды 2Ж-84 | postavschik-zhenskoy-odezhdy-2zh-84-tyak-2zh-84 | до проверки | verified |
| Поставщик женских джинс 2Ж-71 | postavschik-zhenskih-dzhins-2zh-71-tyak-2zh-71 | до проверки | verified |
| Поставщик мужских и женских джинс 2Ж-35 | postavschik-muzhskih-i-zhenskih-dzhins-2zh-35-tyak-2zh-35 | до проверки | verified |
| Поставщик товаров для дома 7-101-103 | postavschik-tovarov-dlya-doma-7-101-103-yuzhnye-vorota-7-101-103 | до проверки | verified |
| Поставщик солнцезащитных очков 2Л-70 | postavschik-solncezaschitnyh-ochkov-2l-70-tyak-2l-70 | до проверки | verified |
| Поставщик TV-SHOP товаров и хозтоваров Е7-98 | postavschik-tv-shop-tovarov-i-hoztovarov-e7-98-yuzhnye-vorota-e7-98 | до проверки | verified |
| Поставщик женской одежды 2Г-105 | postavschik-zhenskoy-odezhdy-2g-105-tyak-2g-105 | до проверки | verified |
| Поставщик женской одежды 2Г-103 | postavschik-zhenskoy-odezhdy-2g-103-tyak-2g-103 | до проверки | verified |
| Поставщик мужских джинс 2Ж-29-31 | postavschik-muzhskih-dzhins-2zh-29-31-tyak-2zh-29-31 | до проверки | verified |
| Поставщик джинс и джинсовок 2Ж-27 | postavschik-dzhins-i-dzhinsovok-2zh-27-tyak-2zh-27 | до проверки | verified |
| Поставщик мужских джинс 2Ж-23-25 | postavschik-muzhskih-dzhins-2zh-23-25-tyak-2zh-23-25 | до проверки | verified |
| Поставщик женских джинс 2Ж-17 | postavschik-zhenskih-dzhins-2zh-17-tyak-2zh-17 | до проверки | verified |
| Поставщик женской одежды 2Г-95 | postavschik-zhenskoy-odezhdy-2g-95-tyak-2g-95 | до проверки | verified |
| Поставщик женской одежды 2Г-91 | postavschik-zhenskoy-odezhdy-2g-91-tyak-2g-91 | до проверки | verified |
| Поставщик электроники Н15 -72-78, Н15 -108-110 | postavschik-elektroniki-n15-72-78-n15-108-110-yuzhnye-vorota-n15-72-78-n15-108-110 | до проверки | verified |
| Поставщик женской одежды 2Г-67 | postavschik-zhenskoy-odezhdy-2g-67-tyak-2g-67 | до проверки | verified |
| Поставщик женской одежды 2Г-75 | postavschik-zhenskoy-odezhdy-2g-75-tyak-2g-75 | до проверки | verified |
| Поставщик нижнего белья 2А-76 | postavschik-nizhnego-belya-2a-76-tyak-2a-76 | до проверки | verified |
| Поставщик нижнего белья 2А-74 | postavschik-nizhnego-belya-2a-74-tyak-2a-74 | до проверки | verified |
| Поставщик нижнего белья 2А-68 | postavschik-nizhnego-belya-2a-68-tyak-2a-68 | до проверки | verified |
| Поставщик нижнего белья 2А-66, 2Б-65 | postavschik-nizhnego-belya-2a-66-2b-65-tyak-2a-66-2b-65 | до проверки | verified |
| Поставщик нижнего белья 2А-54 | postavschik-nizhnego-belya-2a-54-tyak-2a-54 | до проверки | verified |
| Поставщик женских и мужских джинс 4 линия Ряд 2 ж контейнер 121 | nusrato6 | до проверки | verified |
| Поставщик женской одежды 2Г-89-87-85 | postavschik-zhenskoy-odezhdy-2g-89-87-85-tyak-2g-89-87-85 | до проверки | verified |
| Поставщик обуви 2Н-77 | postavschik-obuvi-2n-77-tyak-2n-77 | до проверки | verified |
| Поставщик обуви 2М-70 | postavschik-obuvi-2m-70-tyak-2m-70 | до проверки | verified |
| Поставщик детской обуви ,мужской и женской обуви 2М-38 | salamovorxa | до проверки | verified |
| Поставщик обуви 2М-68 | postavschik-obuvi-2m-68-tyak-2m-68 | до проверки | verified |
| Поставщик обуви 2М-60 | postavschik-obuvi-2m-60-tyak-2m-60 | до проверки | verified |
| Поставщик обуви 2М-54 | postavschik-obuvi-2m-54-tyak-2m-54 | до проверки | verified |
| Поставщик обуви 2М-48 | postavschik-obuvi-2m-48-tyak-2m-48 | до проверки | verified |
| Поставщик обуви 2М-14 | postavschik-obuvi-2m-14-tyak-2m-14 | до проверки | verified |
| Поставщик обуви 2М-28 | postavschik-obuvi-2m-28-tyak-2m-28 | до проверки | verified |
| Поставщик игрушек В3-8-10 | postavschik-igrushek-v3-8-10-yuzhnye-vorota-v3-8-10 | до проверки | verified |
| Поставщик женской обуви Н-102 | postavschik-zhenskoy-obuvi-n-102-tyak-n-102 | до проверки | verified |
| Поставщик обуви Н-100 | postavschik-obuvi-n-100-tyak-n-100 | до проверки | verified |
| Поставщик уходовой косметики Т20-13т | postavschik-uhodovoy-kosmetiki-t20-13t-yuzhnye-vorota-t20-13t | до проверки | verified |
| Поставщик головных уборов 1ст-27 | postavschik-golovnyh-uborov-1st-27-tyak-1st-27 | до проверки | verified |
| Поставщик женской одежды 1ст-26 | postavschik-zhenskoy-odezhdy-1st-26-tyak-1st-26 | до проверки | verified |
| Поставщик TV-SHOP товаров Т20-19 | postavschik-tv-shop-tovarov-t20-19-yuzhnye-vorota-t20-19 | до проверки | verified |
| Поставщик верхней женской одежды 1-24 | primadonna24 | до проверки | verified |
| Поставщик женской одежды 2г-70-72 | postavschik-zhenskoy-odezhdy-2g-70-72-tyak-2g-70-72 | до проверки | verified |
| Поставщик женской одежды 2Г-57 | postavschik-zhenskoy-odezhdy-2g-57-tyak-2g-57 | до проверки | verified |
| Поставщик женских джинс 2Ж-74 | postavschik-zhenskih-dzhins-2zh-74-tyak-2zh-74 | до проверки | verified |
| Поставщик товаров для дома 23-58 | postavschik-tovarov-dlya-doma-23-58-yuzhnye-vorota-23-58 | до проверки | verified |
| Поставщик Мужских, женских джинс 2Ж-72 | postavschik-muzhskih-zhenskih-dzhins-2zh-72-tyak-2zh-72 | до проверки | verified |
| Поставщик TV-SHOP товаров 16-33 | postavschik-tv-shop-tovarov-16-33-yuzhnye-vorota-16-33 | до проверки | verified |
| Поставщик верхней одежды 1-21 | postavschik-verhney-odezhdy-1-21-tyak-1-21 | до проверки | verified |
| Поставщик косметики 16-91-93 | postavschik-kosmetiki-16-91-93-yuzhnye-vorota-16-91-93 | до проверки | verified |
| Поставщик верхней одежды А-92 | postavschik-verhney-odezhdy-a-92-tyak-a-92 | до проверки | verified |
| Поставщик верхней одежды А-99 | postavschik-verhney-odezhdy-a-99-tyak-a-99 | до проверки | verified |
| Поставщик косметики У21-92 | postavschik-kosmetiki-u21-92-yuzhnye-vorota-u21-92 | до проверки | verified |
| Поставщик камуфляжной одежды К-36 | postavschik-kamuflyazhnoy-odezhdy-k-36-tyak-k-36 | до проверки | verified |
| Поставщик товаров для дома Н15-25 | postavschik-tovarov-dlya-doma-n15-25-yuzhnye-vorota-n15-25 | до проверки | verified |
| Поставщик товаров для дома 26а-91 | postavschik-tovarov-dlya-doma-26a-91-yuzhnye-vorota-26a-91 | до проверки | verified |
| Поставщик верхней одежды К-37 | postavschik-verhney-odezhdy-k-37-tyak-k-37 | до проверки | verified |
| Поставщик верхней одежды К-55 | postavschik-verhney-odezhdy-k-55-tyak-k-55 | до проверки | verified |
| Поставщик светотехники Ф22-3-6 | akkostar_ru | до проверки | verified |
| Поставщик светотехники Ф22-8-10 | spartumled | до проверки | verified |
| Поставщик инструментов Ф22-18 | postavschik-instrumentov-f22-18-yuzhnye-vorota-f22-18 | до проверки | verified |
| Поставщик посуды 22Ф-21-23 | korallmagazine | до проверки | verified |
| Точка 7-70; 25-52 (пост официального канала) | zakolki_uzh773 | до проверки | verified |
| Поставщик верхней одежды К-66 | postavschik-verhney-odezhdy-k-66-tyak-k-66 | до проверки | verified |
| Поставщик посуды Ф22-52,53 | postavschik-posudy-f22-52-53-yuzhnye-vorota-f22-52-53 | до проверки | verified |
| Поставщик женских курток К-28 | shantistyle95 | до проверки | verified |
| Поставщик бытовой техники Ф22-63 | postavschik-bytovoy-tehniki-f22-63-yuzhnye-vorota-f22-63 | до проверки | verified |
| Поставщик курток К-27 | postavschik-kurtok-k-27-tyak-k-27 | до проверки | verified |
| Поставщик женской одежды 2ж-42-44 | postavschik-zhenskoy-odezhdy-2zh-42-44-tyak-2zh-42-44 | до проверки | verified |
| Поставщик носков Ж6-61-63 | postavschik-noskov-zh6-61-63-yuzhnye-vorota-zh6-61-63 | до проверки | verified |
| Поставщик Мужских, женских джинс 2Ж-48 | postavschik-muzhskih-zhenskih-dzhins-2zh-48-tyak-2zh-48 | до проверки | verified |
| Поставщик мужских джинс 2Ж-52 | postavschik-muzhskih-dzhins-2zh-52-tyak-2zh-52 | до проверки | verified |
| Поставщик игрушек з9-105-107-109 | postavschik-igrushek-z9-105-107-109-tyak-z9-105-107-109 | до проверки | verified |
| Поставщик детской, подростковой одежды 2ж-66 | postavschik-detskoy-podrostkovoy-odezhdy-2zh-66-tyak-2zh-66 | до проверки | verified |
| Поставщик Мужских, женских джинс 2Ж-68 | postavschik-muzhskih-zhenskih-dzhins-2zh-68-tyak-2zh-68 | до проверки | verified |
| Поставщик женских джинс 2Ж-70 | postavschik-zhenskih-dzhins-2zh-70-tyak-2zh-70 | до проверки | verified |
| Поставщик брюк 2ж-132 | postavschik-bryuk-2zh-132-tyak-2zh-132 | до проверки | verified |
| Поставщик женских джинс 2Ж-130 | postavschik-zhenskih-dzhins-2zh-130-tyak-2zh-130 | до проверки | verified |
| Поставщик женских джинсов 2Ж-128 | postavschik-zhenskih-dzhinsov-2zh-128-tyak-2zh-128 | до проверки | verified |
| Поставщик джинсовой одежды 2Ж-133 | postavschik-dzhinsovoy-odezhdy-2zh-133-tyak-2zh-133 | до проверки | verified |
| Поставщик мужских джинс 2Ж-127 | postavschik-muzhskih-dzhins-2zh-127-tyak-2zh-127 | до проверки | verified |
| Поставщик брюк 2Ж-125 | postavschik-bryuk-2zh-125-tyak-2zh-125 | до проверки | verified |
| Поставщик нижнего белья 2А-107 | postavschik-nizhnego-belya-2a-107-tyak-2a-107 | до проверки | verified |
| Поставщик нижнего белья 2А-111 | postavschik-nizhnego-belya-2a-111-tyak-2a-111 | до проверки | verified |
| Поставщик нижнего белья 2А-125 | postavschik-nizhnego-belya-2a-125-tyak-2a-125 | до проверки | verified |
| Поставщик нижнего белья 2А-102 | postavschik-nizhnego-belya-2a-102-tyak-2a-102 | до проверки | verified |
| Поставщик нижнего белья 2А-104 | postavschik-nizhnego-belya-2a-104-tyak-2a-104 | до проверки | verified |
| Поставщик нижнего белья 2А-96 | postavschik-nizhnego-belya-2a-96-tyak-2a-96 | до проверки | verified |
| Поставщик нижнего белья 2А-108 | postavschik-nizhnego-belya-2a-108-tyak-2a-108 | до проверки | verified |
| Поставщик нижнего белья 2А-114-116 | postavschik-nizhnego-belya-2a-114-116-tyak-2a-114-116 | до проверки | verified |
| Поставщик нижнего белья 2А-118 | postavschik-nizhnego-belya-2a-118-tyak-2a-118 | до проверки | verified |
| Поставщик женская одежды 2Е-14 | postavschik-zhenskaya-odezhdy-2e-14-tyak-2e-14 | до проверки | verified |
| Поставщик TV-SHOP товаров К11-5 | postavschik-tv-shop-tovarov-k11-5-yuzhnye-vorota-k11-5 | до проверки | verified |
| Поставщик парфюмерии FK-PARFUM 13-79 | postavschik-parfyumerii-fk-parfum-13-79-sadovod-13-79 | до проверки | verified |
| Поставщик женской одежды з-33 | postavschik-zhenskoy-odezhdy-z-33-tyak-z-33 | до проверки | verified |
| Поставщик товаров для дома и кухни К11-18-20 | postavschik-tovarov-dlya-doma-i-kuhni-k11-18-20-yuzhnye-vorota-k11-18-20 | до проверки | verified |
| 1000 мелочей тв товары | 1000-melochey-tv-tovary-sadovod-28-90 | до проверки | verified |
| GLOBALFASHION | globalfashionoptom | до проверки | verified |
| KIKO kids | kiko-kids-sadovod-25-54 | до проверки | verified |
| Аура-Женская одежда | b_aura_b | до проверки | verified |
| Бижутерия , Парфюм | bizhuteriya-parfyum-sadovod-st6-10 | до проверки | verified |
| Готовые шторы | gotovye-shtory-sadovod-ank-27 | до проверки | verified |
| Дети рядом. Детская одежда от производителя | deti-ryadom-detskaya-odezhda-ot-proizvoditelya-sadovod-korpus-a-pav-1g-97 | до проверки | verified |
| Детская одежда- Сло шопс | detskaya-odezhda-slo-shops-sadovod-korpus-a-pav-d-106 | до проверки | verified |
| Детский стиль | detskiy-stil-sadovod-korpus-a-pav-1-5-14 | до проверки | verified |
| Диля Садовод-Детская одежда | dilya-sadovod-detskaya-odezhda-sadovod-korpus-b-pav-2b-32 | до проверки | verified |
| ДИМА ШЕР | dima-sher-sadovod-18-128 | до проверки | verified |
| Динь Суан-Хоп | din-suan-hop-sadovod-korpus-b-pav-2d-100 | до проверки | verified |
| Женская одежда "НИНЬ" | zhenskaya-odezhda-nin-sadovod-korpus-a-pav-2v-67 | до проверки | verified |
| Искусственные цветы "Муслим Шоев" | iskusstvennye-cvety-muslim-shoev-sadovod-31-14 | до проверки | verified |
| Косметика, духи, бытовая химия | kosmetika-duhi-bytovaya-himiya-sadovod-korpus-a-pav-l2-2-04 | до проверки | verified |
| Люкс копия часов | lyuks-kopiya-chasov-sadovod-korpus-b-pav-d-47-1u | контрафакт | контрафакт в notes |
| Магазин женской одежды "Алена" | magazin-zhenskoy-odezhdy-alena-sadovod-17-62 | до проверки | verified |
| Магазин носков "Шафиев Махмуд" | magazin-noskov-shafiev-mahmud-sadovod-korpus-a-pav-d-99-1 | до проверки | verified |
| Миллион роз | million-roz-sadovod-31-61 | до проверки | verified |
| Мужская одежда "Таня" | muzhskaya-odezhda-tanya-sadovod-korpus-a-pav-a-05 | до проверки | verified |
| Мужская премиум обувь | luxe_shoess | до проверки | verified |
| Нижнее Белье "Привет" | nizhnee-bele-privet-sadovod-korpus-a-pav-2a-12 | до проверки | verified |
| НОВЫЙ ГОД / ИГРУШКИ / ИСКУССТВЕННЫЕ ЦВЕТЫ | novyy-god-igrushki-iskusstvennye-cvety-sadovod-st6-91 | до проверки | verified |
| Обувь штучно | aliev3737 | до проверки | verified |
| Перчатки-Очки-Бижутерия | perchatki-ochki-bizhuteriya-sadovod-st6-67-1 | до проверки | verified |
| Платон Новиков | platon-novikov-sadovod-korpus-b-pav-1b-20 | до проверки | verified |
| САХАР Бижутерия оптом | sahar-bizhuteriya-optom-sadovod-korpus-a-pav-2d-03 | до проверки | verified |
| Спец Лидер | special_uniform | до проверки | verified |
| Сумки, чемоданы, парфюмерия-Азиз Хакивом | sumki-chemodany-parfyumeriya-aziz-hakivom-sadovod-23-105 | до проверки | verified |
| Сумки-тележки | sumki-telezhki-sadovod-korpus-a-pav-2-sc-1-2 | до проверки | verified |
| ТВ ШОП Ле Монде | tv-shop-le-monde-sadovod-st6-63 | до проверки | verified |
| Текстиль Заира Ибрагимова | tekstil-zaira-ibragimova-sadovod-anl6-07 | до проверки | verified |
| Хоа Туй Тянь | sadovod_1_2_16 | до проверки | verified |
| Шоп Зон одежда | yourshopzone | до проверки | verified |
| SADOVODBAZA.RU / интернет-магазин/витрина | sadovodbaza | контрафакт | контрафакт в notes |

## Сводка по типам проблем

| Уровень | Таблица | Код | Кол-во |
|---|---|---|---|
| error | suppliers | duplicate | 1 |
| info | hidden | hidden_manual | 2 |
| info | suppliers | hidden_unverified | 388 |
| info | suppliers | merged_point | 98 |
| warning | suppliers | duplicate_name | 4 |
| warning | suppliers | kind_unknown | 4 |
| warning | suppliers | no_channel | 1071 |

## Ошибки (1)

| Таблица | Строка | Ключ | Поле | Код | Сообщение | Значение |
|---|---|---|---|---|---|---|
| suppliers | 1177 | postavschik-1000-melochey-samovyvoz-yuzh-vorota-vhod-12-yuzhnye-vorota-vhod-12-samovyvoz-pavilon-ne-ukazan | supplier_id | duplicate | Дубль поставщика (тот же id/канал, что в строке 1176) — строка пропущена | Поставщик 1000 мелочей Самовывоз юж ворота, вход 12 |

## Предупреждения (1079)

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

…и ещё 879. Полный список — import_report.csv.

Номер строки — номер в исходном файле (строка 1 — заголовок).
