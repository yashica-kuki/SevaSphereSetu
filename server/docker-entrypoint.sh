#!/bin/sh
# Runs on every container start: apply pending migrations, optionally seed demo data, then start the API.
set -e

echo "[entrypoint] Applying database migrations..."
npx prisma migrate deploy

if [ "$RUN_SEED" = "true" ]; then
  echo "[entrypoint] RUN_SEED=true: seeding demo data (safe to repeat; resets demo account passwords)..."
  npx prisma db seed
fi

echo "[entrypoint] Starting: $*"
exec "$@"
