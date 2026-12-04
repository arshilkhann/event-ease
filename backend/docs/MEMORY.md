# PROJECT MEMORY

## Current State
- **Backend Status**: Complete for Phase 1 (MVP) + frontend-aligned P1 endpoints; `tsc` build and 4/4 Vitest integration suites (6/6 tests) pass.
- **Current Module**: Complete.
- **Current Phase**: Phase 1 (MVP) ready for frontend integration and production `.env` deployment.

## Completed
- `/docs` AI context system (`CONTEXT.md`, `REQUIREMENTS.md`, `ARCHITECTURE.md`, `API_CONTRACT.md`, `DATABASE.md`, `DECISIONS.md`, `BUSINESS_RULES.md`, `SECURITY.md`, `ERROR_HANDLING.md`, `VALIDATION.md`, `TESTING.md`, `DEPLOYMENT.md`, `TODO.md`, `CHANGELOG.md`).
- Config, logger (with PII/secret redaction), MongoDB connection, centralized `AppError` handler, Zod validation + NoSQL operator sanitization, rate limiting.
- Platform & Tenant Mongoose models + `ScopedRepository` (`orgId` isolation boundary).
- Auth (register, verify email, login + 5-fail 15m lockout, 30m JWT + 7d HTTP-only refresh sessions, password reset) & RBAC/TenantContext middleware.
- Workshops (draft, optimistic `version` edit, publish + plan limits + faculty approval, cancel + cascade, toggle registration, duplicate, public discovery).
- Concurrency-safe Registrations (`findOneAndUpdate` atomic `seatsUsed < capacity` + partial unique index), FIFO waitlist, auto-offer & expiry cascade, capacity increase promotion, CSV export, broadcasts.
- Team delegation (invite/accept/revoke, volunteer restrictions), Venue check-in (code/qr/search, duplicate/wrong-workshop/window checks, manual mark/unmark).
- Faculty approval queue/decisions, Admin overview/institution/user-status/session-reset/unpublish/plan-config/audit-logs, Support tickets, Background worker jobs.

## In Progress
- Adding `GET /api/v1/organizer/workshops/:id`, `PATCH /api/v1/admin/institutions/:id`, and `src/seed.ts`.
- Expanding tests for validation errors, optimistic concurrency, and discovery filtering.

## Important Decisions
- `DEC-001`: `ScopedRepository` enforces `orgId` on tenant collections.
- `DEC-002`: JWT access (30m) + DB-backed refresh sessions (7d) in HTTP-only cookies.
- `DEC-003`: Atomic `findOneAndUpdate` seat claim + unique partial index prevents overbooking without requiring replica-set transactions.
- `DEC-004`: In-memory fallback when Redis is not configured.
- `DEC-005`: P1 endpoints used by `workshop/zip` are included for frontend compatibility.

## Important Constraints
- Zero overbooking and zero duplicate registrations.
- All timestamps stored in UTC.
- No hardcoded secrets; `.env` is gitignored.

## Known Issues
- None active. `tests/helpers/testDb.ts` uses local `C:\Program Files\MongoDB\Server\8.3\bin\mongod.exe` when present to avoid downloading 600MB in tests.

## Next Actions
- Run `npm run build`, `npm test`, and verify live server `/api/v1/health`.

## Important Files
- `src/app.ts` — Express app, middleware pipeline, `/api/v1` router mount.
- `src/repositories/scoped.repository.ts` — Multi-tenant `orgId` isolation boundary.
- `src/services/registration.service.ts` — Atomic seat claim & waitlist promotion.
- `src/jobs/worker.jobs.ts` — Auto-close, offer expiry cascade, no-show, reminders, email retry.
