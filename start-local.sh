#!/bin/sh
set -eu
cd "$(dirname "$0")"
command -v docker >/dev/null || { echo 'Установите Docker и Docker Compose.'; exit 1; }
if [ ! -f .env ]; then
  umask 077
  printf 'POSTGRES_PASSWORD=%s\n' "$(od -An -N24 -tx1 /dev/urandom | tr -d ' \n')" > .env
fi
docker compose up -d --build
printf '\nBlitz Arena: http://localhost:3000\nПервый запуск может занять несколько минут. Остановить: docker compose down\n'
