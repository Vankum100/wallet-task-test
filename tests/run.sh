#!/bin/sh
set -eu
export COMPOSE_PROJECT_NAME="wallet-test-$(node -p 'crypto.randomUUID()')"
export WALLET_PORT=0
trap 'docker compose down -v' EXIT
docker compose up -d --build --wait
test "$(docker compose ps -q app | wc -l)" -eq 2
WALLET_URL="http://$(docker compose port nginx 80)/graphql" node --test tests/wallet.test.mjs
