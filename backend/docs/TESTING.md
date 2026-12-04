# Testing Strategy

- **Runner**: Vitest + Supertest + `mongodb-memory-server` (isolated per-suite in-memory MongoDB, zero external dependencies).
- **Priority Test Suites**:
  1. **Auth & Security**: Registration, email verification gate, login lockout after 5 failures, refresh/logout invalidation, password reset invalidating sessions, RBAC 401/403 enforcement.
  2. **Concurrency & Seat Integrity**: Simultaneous registration requests on last seat (e.g., 20 concurrent requests for 5 seats -> exactly 5 Confirmed, 0 overbooking, 0 duplicates); idempotency on retry.
  3. **Waitlist Cascade**: Cancel releases seat -> first waitlisted user gets `Offered` -> expiry cascades to next -> capacity increase promotes `N` users.
  4. **Tenant Isolation & Team Permissions**: Cross-org access denied (`403`); Volunteer blocked from CSV export and workshop edit (`403`); Committee blocked from workshop cancel and team management (`403`).
  5. **Check-in & Lifecycle**: Valid scan, duplicate scan (`already`), wrong workshop (`wrong_workshop`), cancelled code rejected, manual unmark audit-logged, auto-close & no-show jobs.
