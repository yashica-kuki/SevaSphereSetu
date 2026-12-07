# Running SevaSphere with Docker

One command starts PostgreSQL, the API and the web app.

> **Status:** these files were written and checked for syntax (compose file, entrypoint script, nginx config tested
> against the real API), but a full `docker compose up --build` was **not** run by the author's tooling.
> If a step fails, see *Troubleshooting* below and fix forward.

## Prerequisites
- Docker Desktop 4.30+ (Docker Engine 24+ with Compose v2). Check with `docker compose version`.
- Ports 8080 (web), 5000 (API, localhost only) and 5433 (database, localhost only) free, or change them in `.env`.

## Quick start
```bash
cp .env.example .env        # Windows cmd: copy .env.example .env
# edit .env: set POSTGRES_PASSWORD and JWT_SECRET (see comments inside)
docker compose up --build
```
Open **http://localhost:8080**. The first start applies the database migrations and, because `RUN_SEED=true`,
creates the demo accounts (see the root README for the logins).

Optional keys go in `.env`: `GEMINI_API_KEY`, `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` (Sandbox).

## What runs
| Service | Image / build | Port | Purpose |
|---|---|---|---|
| `db` | `postgres:16-alpine` | 127.0.0.1:5433 -> 5432 | PostgreSQL, data in the `pgdata` volume |
| `server` | `./server/Dockerfile` (`node:22-bookworm-slim`) | 127.0.0.1:5000 | Express API; runs `prisma migrate deploy` on start |
| `client` | `./client/Dockerfile` (`node:22-alpine` build, `nginx:1.27-alpine` runtime) | 8080 -> 80 | Static React app; proxies `/api` to the API |

Volumes: `pgdata` (database), `uploads` (NGO documents and impact evidence, mounted at `/app/private_uploads`).

The browser talks only to nginx, so login cookies are first-party and no CORS setup is needed.

## Key versions
| Component | Version |
|---|---|
| Node.js | 22 (LTS) |
| PostgreSQL | 16 |
| nginx | 1.27 |
| Prisma / @prisma/client | 6.19.x |
| Express | 4.21 |
| React / Vite | 18.3 / 6.x |
| AG Grid Community | 36.x |
| Bryntum Scheduler | 7.3.x (trial package) |
| LangChain core / LangGraph | 1.3 / 1.7 |

## Everyday commands
```bash
docker compose up -d --build         # start in the background
docker compose logs -f server        # follow API logs
docker compose ps                    # health status of each service
docker compose exec db psql -U sevakarma -d sevakarma    # SQL shell
docker compose exec server npx prisma db seed            # re-run the demo seed
docker compose down                  # stop (data is kept)
docker compose down -v               # stop and DELETE the database and uploads
```

## Production notes
- Set `RUN_SEED=false` (the seed resets the demo account passwords).
- Serve the site over https (a reverse proxy or your host's TLS) and set `COOKIE_SECURE=true` and `CLIENT_URL=https://your-domain`.
- Do not publish the database port; remove the `ports:` entry of `db`.
- Use a long random `JWT_SECRET` and a strong database password; never commit `.env`.
- PayPal stays in Sandbox mode (`PAYPAL_MODE=sandbox` is fixed in the compose file).

## Troubleshooting
| Symptom | Fix |
|---|---|
| `Set POSTGRES_PASSWORD in .env` / `Set JWT_SECRET in .env` | You did not copy `.env.example` to `.env`, or left those values empty. |
| Server restarts, log says it cannot connect to the database | Your `POSTGRES_PASSWORD` has special characters. Use letters and digits only, then `docker compose down -v` and start again. |
| Login succeeds but you are logged out immediately | `COOKIE_SECURE=true` while using plain http. Set it to `false` for http, `true` only for https. |
| `exec ./docker-entrypoint.sh: no such file or directory` | Windows line endings. The repo's `.gitattributes` prevents this; run `git add --renormalize .` and rebuild with `--no-cache`. |
| Port already in use | Change `WEB_PORT`, `API_PORT` or `DB_PORT` in `.env`. |
| Changed code is not showing | `docker compose up -d --build` (images are rebuilt only with `--build`). |
| Blank page or 502 on `/api` | `docker compose ps` and `docker compose logs server`; the web container waits for a healthy API. |
