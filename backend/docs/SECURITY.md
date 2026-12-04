# Security Specification

- **Authentication**:
  - Passwords hashed with `bcryptjs` (cost >= 10, per-user salt). Never stored or returned in API responses.
  - Access token: JWT signed with `JWT_ACCESS_SECRET` (30m expiry), sent in HTTP-only `SameSite=Lax` cookie (plus optional Bearer header).
  - Refresh token: Cryptographically random token hashed (SHA-256) in `Session` collection (7d expiry), rotated/validated server-side, invalidated on logout, password reset, or admin session reset.
- **Authorization**:
  - Every protected route runs `authenticate` -> `requireVerified` (where required) -> `requireRole` / `resolveTenantContext` -> object-level ownership/membership check.
  - Never trust client-supplied `userId`, `role`, or `orgId` over authenticated identity.
- **Input Validation & Injection Prevention**:
  - All `body`, `query`, and `params` validated via Zod schemas.
  - Sanitize MongoDB query operators (`$` / `.` stripping) to prevent NoSQL injection.
- **HTTP Hardening**:
  - `helmet` security headers, strict `cors` origin allowlist, `express.json({ limit: '1mb' })`.
  - Rate limiting on `/auth/login`, `/auth/register`, `/auth/forgot-password`, `/auth/resend-verification`, and `/registrations`.
- **Data Privacy & Secrets**:
  - No secrets hardcoded; loaded via validated `env.ts`.
  - Never log `password`, `passwordHash`, tokens, or secrets.
  - Error responses never leak stack traces in production.
