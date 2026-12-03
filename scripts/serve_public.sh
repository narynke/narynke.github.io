#!/usr/bin/env bash
# Снимок сайта + локальный HTTP-сервер.
# Пытается поднять бесплатный туннель без аккаунта (cloudflared, затем SSH localhost.run).
# На этой машине туннели могут не заработать (исходящий трафик по сути только HTTPS:443).
# Рабочий запасной путь без регистрации: см. HOSTING.md и команду netlify --allow-anonymous ниже.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PORT="${PORT:-8780}"
WWW="${WWW:-/tmp/narynke-www}"
RUN="$ROOT/.run"
TOOLS="$ROOT/.tools"
CLOUDFLARED="${CLOUDFLARED:-$TOOLS/cloudflared-linux-amd64}"
mkdir -p "$RUN"

log() { printf '%s\n' "$*"; }
die() { printf 'Ошибка: %s\n' "$*" >&2; exit 1; }

sync_www() {
  rm -rf "$WWW"
  mkdir -p "$WWW"
  python3 - "$ROOT" "$WWW" <<'PY'
import shutil, sys
from pathlib import Path
root, dest = Path(sys.argv[1]), Path(sys.argv[2])
skip_dirs = {'.git', '__pycache__', 'node_modules', '.venv', '.tools', '.run', 'raw'}
def skip(path: Path) -> bool:
    parts = path.relative_to(root).parts
    if any(p in skip_dirs for p in parts):
        return True
    name = path.name
    if name.startswith('scrape_') and path.suffix == '.py':
        return True
    if name in {'.DS_Store'}:
        return True
    return False
n = 0
for p in root.rglob('*'):
    if not p.is_file() or skip(p):
        continue
    out = dest / p.relative_to(root)
    out.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(p, out)
    n += 1
print('скопировано файлов:', n)
PY
}

start_server() {
  if [[ -f "$RUN/http.pid" ]] && kill -0 "$(cat "$RUN/http.pid")" 2>/dev/null; then
    # если слушает тот же порт — оставляем
    log "Локальный сервер уже работает (PID $(cat "$RUN/http.pid")), порт $PORT"
    return
  fi
  nohup python3 - "$PORT" "$WWW" >"$RUN/http.log" 2>&1 <<'PY' &
import sys
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial

class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('X-Robots-Tag', 'noindex, nofollow')
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()
    def log_message(self, fmt, *args):
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

port, directory = int(sys.argv[1]), sys.argv[2]
httpd = ThreadingHTTPServer(('0.0.0.0', port), partial(Handler, directory=directory))
print('listening on 0.0.0.0:%s dir=%s' % (port, directory), flush=True)
httpd.serve_forever()
PY
  echo $! >"$RUN/http.pid"
  sleep 0.3
  kill -0 "$(cat "$RUN/http.pid")" 2>/dev/null || die "HTTP-сервер не запустился, см. $RUN/http.log"
  log "Локальный сервер: http://127.0.0.1:$PORT  (PID $(cat "$RUN/http.pid"))"
}

url_ok() {
  local u="$1" code
  code="$(curl -sS -o /dev/null -w '%{http_code}' --connect-timeout 10 --max-time 15 "$u/" || true)"
  [[ "$code" == "200" ]]
}

start_cloudflared() {
  [[ -x "$CLOUDFLARED" ]] || return 1
  : >"$RUN/tunnel.log"
  nohup "$CLOUDFLARED" tunnel --no-autoupdate --protocol http2 --url "http://127.0.0.1:$PORT" \
    >"$RUN/tunnel.log" 2>&1 &
  echo $! >"$RUN/tunnel.pid"
  local url="" i
  for i in $(seq 1 20); do
    sleep 0.5
    url="$(grep -Eo 'https://[a-z0-9-]+\.trycloudflare\.com' "$RUN/tunnel.log" | tail -1 || true)"
    if [[ -n "$url" ]]; then
      # URL сам по себе недостаточен: ждём реальную 200, иначе 530
      local j
      for j in $(seq 1 8); do
        if url_ok "$url"; then
          printf '%s\n' "$url" >"$RUN/public_url.txt"
          log "Туннель cloudflared: $url  (PID $(cat "$RUN/tunnel.pid"))"
          return 0
        fi
        sleep 2
      done
      log "cloudflared выдал $url, но снаружи нет 200 — останавливаю"
      kill "$(cat "$RUN/tunnel.pid")" 2>/dev/null || true
      return 1
    fi
    if ! kill -0 "$(cat "$RUN/tunnel.pid")" 2>/dev/null; then
      log "cloudflared завершился, см. $RUN/tunnel.log"
      return 1
    fi
  done
  log "cloudflared не дал URL за отведённое время"
  kill "$(cat "$RUN/tunnel.pid")" 2>/dev/null || true
  return 1
}

start_localhost_run() {
  : >"$RUN/tunnel.log"
  nohup ssh -N \
    -o StrictHostKeyChecking=accept-new \
    -o UserKnownHostsFile="$RUN/ssh_known_hosts" \
    -o ExitOnForwardFailure=yes \
    -o ServerAliveInterval=30 \
    -o ServerAliveCountMax=3 \
    -R "80:127.0.0.1:$PORT" \
    nokey@localhost.run \
    >"$RUN/tunnel.log" 2>&1 &
  echo $! >"$RUN/tunnel.pid"
  local url="" i
  for i in $(seq 1 25); do
    sleep 1
    url="$(grep -Eo 'https://[a-zA-Z0-9.-]+' "$RUN/tunnel.log" | head -1 || true)"
    if [[ -n "$url" ]]; then
      printf '%s\n' "$url" >"$RUN/public_url.txt"
      log "Туннель localhost.run: $url  (PID $(cat "$RUN/tunnel.pid"))"
      return 0
    fi
    if ! kill -0 "$(cat "$RUN/tunnel.pid")" 2>/dev/null; then
      log "localhost.run не запустился, см. $RUN/tunnel.log"
      return 1
    fi
  done
  log "localhost.run не дал URL"
  kill "$(cat "$RUN/tunnel.pid")" 2>/dev/null || true
  return 1
}

sync_www
start_server

if [[ -f "$RUN/public_url.txt" ]] && url_ok "$(cat "$RUN/public_url.txt")"; then
  log "Публичный URL уже отвечает 200: $(cat "$RUN/public_url.txt")"
else
  start_cloudflared || start_localhost_run || true
fi

if [[ -f "$RUN/public_url.txt" ]] && url_ok "$(cat "$RUN/public_url.txt")"; then
  log ""
  log "Готово. Откройте на телефоне:"
  log "$(cat "$RUN/public_url.txt")"
  log "Ссылка живёт, пока работают этот компьютер и процессы сервера/туннеля — либо пока жив деплой из HOSTING.md."
else
  log ""
  log "Локальный сервер: http://127.0.0.1:$PORT"
  log "Бесплатный туннель без аккаунта с этой машины не поднялся."
  log "Запасной путь без регистрации (ссылка на Netlify, обычно ~1 час, пока не закрепите):"
  log "  npx --yes netlify-cli deploy --allow-anonymous --dir $WWW --no-build --json"
  log "Подробности и текущая публичная ссылка: $ROOT/HOSTING.md"
  if [[ -f "$RUN/public_url.txt" ]]; then
    log "Последний известный URL (проверьте вручную): $(cat "$RUN/public_url.txt")"
  fi
fi
