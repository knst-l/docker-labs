#!/bin/sh
set -eu
cd "$(dirname "$0")"

url=${1:-http://127.0.0.1:8086/}
page=/usr/share/nginx/html/index.html
original=$(docker compose exec -T nginx cat "$page")

restore() {
    printf '%s\n' "$original" | docker compose exec -T nginx sh -c "cat > $page"
    docker compose restart tarantool >/dev/null
}
trap restore EXIT

docker compose restart tarantool >/dev/null
before=$(curl --retry 10 --retry-all-errors --retry-delay 1 -fsS "$url")
test "$before" = "$original"

new="<h1>Проверка кеша $(date +%s)</h1>"
printf '%s\n' "$new" | docker compose exec -T nginx sh -c "cat > $page"
test "$(curl -fsS "$url")" = "$before"

echo 'Ждём 310 секунд без запросов к приложению'
sleep 310
test "$(curl -fsS "$url")" = "$new"
echo 'Проверка пройдена'
