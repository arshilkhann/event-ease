# Event Ease Backend

Production-ready REST API and background worker for **Event Ease** (workshop discovery, registration, concurrency-safe capacity & waitlist management, team delegation, venue check-in, faculty approval, and admin operations).

## Tech Stack
- Node.js + Express + TypeScript (Modular Monolith)
- MongoDB + Mongoose (with `ScopedRepository` multi-tenant isolation)
- Zod validation, JWT + HTTP-only refresh sessions, bcryptjs, Helmet, Rate Limiting
- Vitest + Supertest + `mongodb-memory-server`

## Setup
```bash
cp .env.example .env
npm install
npm run dev
```

## Scripts
- `npm run dev` — Start API server (and in-process worker when `WORKER_ENABLED=true`)
- `npm run worker` — Start standalone worker process
- `npm run build` — Build to `dist/`
- `npm start` — Run compiled production server
- `npm test` — Run automated test suite

## Documentation
See `/docs` for architecture, API contract, database schema, business rules, security, and decisions.
