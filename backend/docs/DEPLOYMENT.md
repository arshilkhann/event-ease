# Deployment & Environment

## Environment Variables (`.env.example`)
- `NODE_ENV` (`development` | `test` | `production`)
- `PORT` (default `4000`)
- `MONGODB_URI` (MongoDB connection string)
- `REDIS_URL` (optional; falls back to in-memory store when omitted)
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`
- `CORS_ORIGIN` (frontend origin, e.g. `http://localhost:3000`)
- `APP_BASE_URL` (for email deep links)
- `EMAIL_PROVIDER` (`console` | `smtp`), `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`
- `WORKER_ENABLED` (`true` | `false`, or run `npm run worker` separately in production)

## Commands
- `npm install`
- `npm run dev` — Run API + worker in watch mode
- `npm run worker` — Run standalone worker process
- `npm run build` — Compile TypeScript (`tsc`)
- `npm start` — Run compiled production server (`dist/server.js`)
- `npm test` — Run Vitest integration & unit suites

## Health Check
- `GET /api/v1/health` returns `200 OK` with `{ status: "ok", db: "connected", uptime }`.
