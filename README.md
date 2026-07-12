# Territory CRM

Relationship-mapping CRM for a single pharma territory rep — accounts, contacts,
org-chart mapping, and route planning. This is the productionized version of the
original single-file Claude artifact prototype (`territory_11.html`, kept in the repo
root for reference): same data model, same UI, but backed by a real SQLite database
and a small Express server instead of `window.storage`, so it runs anywhere with a
persistent URL instead of being tied to a Claude.ai session.

## Architecture

- `server/index.js` — Express app. Serves the frontend from `public/` and exposes:
  - `GET /api/state` — returns the full app state (`{ accounts: [...], route: [...] }`)
  - `PUT /api/state` — replaces the full app state (called by the frontend's
    debounced autosave, same cadence as the original `window.storage.set` calls)
- `server/db.js` — SQLite schema (`accounts`, `contacts`, `app_meta`) and the
  read/write functions that translate between the relational tables and the nested
  JSON shape the frontend expects. The data model is unchanged from the prototype.
- `public/index.html` — the frontend. Same markup/CSS/JS as the original artifact,
  with `window.storage.get/set` swapped for `fetch('/api/state')` calls, and the
  brand fonts (Fraunces / IBM Plex Sans / IBM Plex Mono) wired up via Google Fonts.
- `scripts/migrate.js` — one-time import of a JSON file produced by the app's
  **Export** button, to seed the database from existing data.
- `data/territory.db` — the SQLite file (gitignored; created automatically on first run).

The frontend still works the way it always did: it holds the whole app state in
memory and does a single debounced save 500ms after any change. The server just
persists that whole-state blob into normalized SQL tables instead of a single
Claude-account-scoped key, which is enough for a single-user tool and keeps the
frontend changes minimal. If this becomes multi-user later, the natural next step
is per-record REST endpoints plus auth — a bigger, separate decision.

## Local development

```bash
npm install
npm start          # serves the app at http://localhost:3000
```

Set `PORT` and/or `DB_PATH` to override defaults:

```bash
PORT=4000 DB_PATH=./data/territory.db npm start
```

## Migrating existing data

In the old Claude-artifact version, click **Export** to download a JSON file of
your accounts/contacts. Then seed the new database with it:

```bash
npm run migrate -- /path/to/exported-data.json
```

This replaces whatever is currently in the database with the contents of the file
— run it once against a fresh `data/territory.db` before putting the app in front
of anyone.

## Deployment

The app needs **persistent disk** (SQLite is a file), so it fits best on a platform
with a durable volume rather than a stateless/serverless one.

### Easiest path: Render (one click)

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/steveactionrealty/SC-s-Territory-CRM)

`render.yaml` in this repo is a Render "Blueprint" — it already describes the
service, the build/start commands, and a 1GB persistent disk mounted where the
database expects it. Clicking the button walks you through:

1. Sign in to Render (GitHub login is the fastest way in)
2. Render reads `render.yaml` and shows you the plan it's about to create — confirm it
3. Wait for the first build/deploy to finish (a few minutes)
4. You get a URL like `territory-crm.onrender.com` — that's your permanent link

Render's **free tier can't attach a persistent disk at all** — the database
file needs a real disk to survive restarts, so this Blueprint is set to
Render's paid **Starter** instance plan, which supports one. Check Render's
own pricing page during checkout for the exact current rate before
confirming — don't take a number from anywhere else, including this file, as
gospel by the time you read it.

### Other options

- **Railway / Fly.io** — same idea: attach a small persistent volume, mount it
  at `/data`, set `DB_PATH=/data/territory.db`, run `npm install && npm start`.
- **A plain VPS** (DigitalOcean, EC2, etc.) — clone the repo, `npm install`,
  run under `pm2` or a systemd service, put nginx in front for TLS/domain.

After first deploy, run the migration script once (either via a one-off shell on
the host, or by copying the DB file up) to bring over existing data.

If this ever needs to scale beyond one rep (the HOA and small-business CRM builds
mentioned in the handoff brief, or a multi-tenant version of Territory itself),
swap `better-sqlite3` for a hosted Postgres and add per-tenant scoping — the
`server/db.js` module is the only place that would need to change, since the
frontend and API contract stay the same.

## Preserved features

Everything from the prototype carries over unchanged: account/contact CRUD,
Google Maps deep links (single-stop and multi-stop route builder), click-to-call
and click-to-email, the org-chart map view, sidebar state/city filtering and
search, the custom confirm modal, and the 7-second undo toast for deletions.
