# Публичный доступ к «НаРынке»

Постоянный бесплатный адрес (GitHub Pages, публичный репозиторий):

- **Сайт:** https://narynke.github.io/
- **Репозиторий:** https://github.com/narynke/narynke.github.io
- **Источник:** ветка `main`, папка `/` (корень)
- **Срок:** пока репозиторий публичный и Pages включены. Эта машина для просмотра не нужна.

Поисковикам тест по-прежнему закрыт: `robots.txt` с `Disallow: /` и `<meta name="robots" content="noindex, nofollow">`.

## Как обновлять сайт

Каталог не пересобирайте без нужды: на GitHub уходит тот же статический снимок (`index.html` в корне, без `data/raw/`, без `scripts/scrape_*.py`, без `.run/`, `.tools/` и секретов).

```bash
cd /путь/к/локальной/копии/narynke.github.io
# внесите правки в файлы сайта
git add -A
git status   # проверьте, что нет .run, .tools, data/raw, токенов
git commit -m "Обновление сайта"
git push origin main
```

Через 1–2 минуты после успешного push GitHub Pages пересоберёт сайт по тому же адресу https://narynke.github.io/. Статус сборки: вкладка Actions или Settings → Pages.

Лента постов обновляется автоматически раз в час workflow «Обновление ленты» (`scripts/update_feed.js`): обход публичных `t.me/s/<канал>`, сжатие фото, запись `data/feed.json`, удаление старых снимков. Коммит только если что-то изменилось. Запуск вручную: Actions → «Обновление ленты» → Run workflow.

Заготовка чистого снимка из рабочего каталога проекта (если правите исходники в `supplier-aggregator`):

```bash
cd /workspace/supplier-aggregator
./scripts/serve_public.sh          # обновит /tmp/narynke-www без raw/scrape/.run/.tools
# скопируйте изменившиеся файлы в клон narynke.github.io, затем git commit и git push
```

## Локальная проверка

```bash
cd /workspace/supplier-aggregator
./scripts/serve_public.sh
# затем откройте http://127.0.0.1:8780
```

Локальный сервер сам по себе не публичный. PID и журнал — в `.run/http.pid` и `.run/http.log` (этот каталог в репозиторий не входит).

Остановка: `kill "$(cat /workspace/supplier-aggregator/.run/http.pid)"`.
