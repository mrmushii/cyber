#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

WITH_DESKTOP=false
if [[ "${1:-}" == "--desktop" ]]; then
  WITH_DESKTOP=true
fi

echo "==> Checking Docker daemon..."
if ! docker info >/dev/null 2>&1; then
  echo "ERROR: Docker is not running. Start Docker Desktop / OrbStack and try again."
  exit 1
fi

if [[ ! -f .env ]]; then
  echo "==> Creating .env from .env.example (dev/demo mode enabled)..."
  cp .env.example .env
  RAND_SECRET="$(openssl rand -hex 24 2>/dev/null || echo 'dev-session-secret-key-cyberverse-32b')"
  RAND_HMAC="$(openssl rand -hex 24 2>/dev/null || echo 'dev-flag-hmac-secret-cyberverse-32b')"
  if [[ "$(uname)" == "Darwin" ]]; then
    sed -i '' "s|^SECRET_KEY=.*|SECRET_KEY=${RAND_SECRET}|" .env
    sed -i '' "s|^FLAG_HMAC_SECRET=.*|FLAG_HMAC_SECRET=${RAND_HMAC}|" .env
    sed -i '' "s|^ALLOW_DEV_AUTH=.*|ALLOW_DEV_AUTH=true|" .env
  else
    sed -i "s|^SECRET_KEY=.*|SECRET_KEY=${RAND_SECRET}|" .env
    sed -i "s|^FLAG_HMAC_SECRET=.*|FLAG_HMAC_SECRET=${RAND_HMAC}|" .env
    sed -i "s|^ALLOW_DEV_AUTH=.*|ALLOW_DEV_AUTH=true|" .env
  fi
else
  echo "==> Using existing .env"
fi

echo "==> Building lab target & AttackBox images..."
docker build -t cyberverse-attackbox-terminal:latest ./labs/attackbox-terminal
docker build -t cyberverse-sqli-box:latest ./labs/sqli-box
docker build -t cyberverse-xss-box:latest ./labs/xss-box
docker build -t cyberverse-dvwa:latest ./labs/dvwa

echo "==> Pulling OWASP Juice Shop image..."
docker pull bkimminich/juice-shop:latest

if [[ "$WITH_DESKTOP" == "true" ]]; then
  echo "==> Pulling Kali Desktop image (~2.5 GB download, ~8 GB extracted)..."
  docker pull kasmweb/kali-rolling-desktop:1.15.0
else
  echo "==> Skipping Kali Desktop pull (pass --desktop if you have ~10 GB free disk and want GUI Kali)."
fi

echo "==> Starting CyberVerse Lite stack (Postgres, Traefik, FastAPI, Next.js)..."
docker compose up --build -d

echo "==> Waiting for backend to become healthy..."
for i in $(seq 1 30); do
  if docker compose exec -T backend curl -sf http://localhost:8000/api/health >/dev/null 2>&1; then
    break
  fi
  sleep 2
done

echo "==> Seeding initial Superadmin..."
docker compose exec -T backend python -m app.cli create-superadmin \
  --email superadmin@iiuc.ac.bd \
  --password SuperSecure123!

echo ""
echo "============================================================"
echo " CyberVerse Lite is running!"
echo " Open: http://localhost"
echo ""
echo " Demo logins (dev mode):"
echo "   Student:    c233125@iiuc.ac.bd  (via IIUC Google button)"
echo "   Superadmin: superadmin@iiuc.ac.bd / SuperSecure123!"
echo ""
echo " To stop everything later:"
echo "   docker compose down"
echo "============================================================"

