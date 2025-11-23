# TinyLink

TinyLink is a small URL shortener (like bit.ly) built with Node.js + Express, TailwindCSS (via CDN), and Postgres.

## Features

- Create short links (optional custom code)
- Redirect by code (302) and increments clicks + last_clicked
- Soft-delete links (deleted links return 404)
- Dashboard and Stats pages
- Health check at `/healthz`

## Quick start (local)

1. Copy `.env.example` to `.env` and set `DATABASE_URL` and `BASE_URL`.
2. Install deps and run:

```bash
npm install
npm run dev
```

The server will create the `links` table automatically on startup.

## API endpoints

- `POST /api/links` → create link (409 if code exists)
- `GET /api/links` → list links
- `GET /api/links/:code` → stats for a single code
- `DELETE /api/links/:code` → delete link

## Health check

- `GET /healthz` returns `{ "ok": true, "version": "1.0" }`

## Deployment

You can deploy to Vercel (serverless functions) or Render/Railway (dedicated service). Set environment variables and point the domain to `BASE_URL`.
