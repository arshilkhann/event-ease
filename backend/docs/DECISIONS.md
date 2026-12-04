# Architecture Decision Log

## DEC-001
- **Decision**: Use MongoDB + Mongoose with an explicit `ScopedRepository` base class for tenant-isolated collections.
- **Why**: Required by PRD (MERN stack) and `Architecture.pdf` (Scoped repository layer injects `orgId` into every filter and write).
- **Alternatives considered**: Raw Mongoose models imported directly in services (rejected because it risks cross-tenant data leaks).
- **Impact**: All tenant-scoped queries go through `ScopedRepository(Model, orgId)` except explicitly sanctioned public/user-scoped queries.
- **Date**: 2026-12-04

## DEC-002
- **Decision**: Use JWT access tokens (30m) + opaque/hashed refresh sessions (7d) stored in HTTP-only, SameSite=Lax cookies, with optional Bearer token support for API clients/tests.
- **Why**: Satisfies NFR-SEC-01 (HTTP-only cookies) and FR-AUTH-04 (server-side refresh session invalidation on logout/password reset).
- **Alternatives considered**: Stateless-only JWT without session store (rejected because logout and admin session reset require server-side revocation).
- **Impact**: `Session` collection in MongoDB tracks active refresh tokens; access tokens remain stateless for 30m or until user suspension/revocation check.
- **Date**: 2026-12-04

## DEC-003
- **Decision**: Enforce concurrency-safe seat allocation using atomic MongoDB `findOneAndUpdate` on `Workshop` (`seatsUsed < capacity`) paired with a unique compound index `(workshopId, userId)` on active registrations.
- **Why**: Guarantees zero overbooking (NFR-REL-01) and zero duplicate registrations (FR-REG-02) even on standalone MongoDB without requiring a replica-set transaction, while remaining compatible with replica-set transactions in production.
- **Alternatives considered**: Read-then-write in application memory (rejected due to race conditions under 200 concurrent requests).
- **Impact**: `Workshop` maintains an atomic `seatsUsed` counter synchronized with `Confirmed`, `Offered`, and `Attended` registrations.
- **Date**: 2026-12-04

## DEC-004
- **Decision**: Support Redis when `REDIS_URL` is configured, with a clean in-memory adapter fallback for local development and automated testing.
- **Why**: `Architecture.pdf` specifies Redis for cache/queues/rate limits, while local Windows dev environments may not have Redis running.
- **Alternatives considered**: Hard-requiring Redis at startup (rejected for developer ergonomics).
- **Impact**: Rate limiting, caching, and worker job scheduling work identically in dev/test and production.
- **Date**: 2026-12-04

## DEC-005
- **Decision**: Include P1 endpoints that already exist in the frontend (`workshop/zip`) — specifically Faculty Approval (`FR-APR-01..03`), Broadcasts (`FR-RM-06`), Custom Questions (`FR-WS-10`), and Manual Add Registrant (`FR-RM-04`).
- **Why**: Frontend already renders these screens and actions; keeping API contracts aligned prevents broken UI flows.
- **Alternatives considered**: Strictly deferring all P1 endpoints (rejected because frontend `FacultyApprovalScreen` and `OrganizerDashboardScreen` invoke them).
- **Impact**: Complete compatibility with the existing React frontend.
- **Date**: 2026-12-04
