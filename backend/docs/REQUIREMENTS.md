# Backend Requirements (Derived from Event_Ease_PRD.pdf)

| ID | Description | Source | Priority | Backend Impact | Status |
|---|---|---|---|---|---|
| REQ-001 | Visitor registration with name, email, password, role intent; email verification (24h single-use, 3/hr resend limit) | FR-AUTH-01, FR-AUTH-02 | P0 | Auth routes, User model, Token/Email service | Pending |
| REQ-002 | Email/password login, 5-failure 15m lockout, 30m access + 7d refresh HTTP-only cookies, logout invalidation | FR-AUTH-03, FR-AUTH-04 | P0 | Auth service, Session store, Lockout tracking | Pending |
| REQ-003 | Password reset via 30m single-use email token; invalidates all active sessions | FR-AUTH-05 | P0 | Auth service, Session revocation | Pending |
| REQ-004 | RBAC & object-level authorization on every protected API; organizer onboarding before first publish | FR-AUTH-06, FR-AUTH-07 | P0 | AuthZ middleware, Org onboarding gate | Pending |
| REQ-005 | User profile view/edit (name, phone, institution, course/year, reminder prefs); account deletion request | FR-USER-01..03 | P0/P1 | User profile APIs, anonymisation job | Pending |
| REQ-006 | Organization profile CRUD (unique name per city) & Institution management + optional faculty approval toggle | FR-ORG-01, FR-ORG-02 | P0/P1 | Organization & Institution models/APIs | Pending |
| REQ-007 | Workshop CRUD (Draft, Publish, Edit with optimistic concurrency `version`, Cancel with reason, Close/Reopen, Duplicate) | FR-WS-01..08 | P0/P1 | Workshop model, ScopedRepo, Plan limit check | Pending |
| REQ-008 | Auto-close registration at `regCloseIso`/`startIso` and mark `Completed` after `endIso` | FR-WS-07 | P0 | Worker scheduler job | Pending |
| REQ-009 | Public workshop discovery: paginated list (20/page), keyword search, filters (date, category, mode, availability), shareable detail, eligibility check | FR-DISC-01..06 | P0 | Public discovery routes (no PII) | Pending |
| REQ-010 | Concurrency-safe, idempotent workshop registration & cancellation; zero overbooking | FR-REG-01..05 | P0 | Atomic seat claim, Registration unique index | Pending |
| REQ-011 | Real-time seats remaining, FIFO waitlist join, auto-offer on seat release (24h window), offer expiry cascade, capacity increase promotion | FR-CAP-01..05 | P0 | Waitlist service, Offer expiry worker job | Pending |
| REQ-012 | Registration management: paginated list, search/filter, remove with reason, manual add (P1), CSV export, broadcast (P1), dashboard metrics | FR-RM-01..07 | P0/P1 | Registration management APIs, CSV generator | Pending |
| REQ-013 | Team delegation: invite committee/volunteer (7d single-use), role permissions, immediate revocation, volunteer 24h post-event expiry | FR-TEAM-01..04 | P0 | TeamMembership model, invite/revoke APIs | Pending |
| REQ-014 | Check-in & attendance: unique >=8-char non-guessable code, scan/search check-in, exception handling, manual override, auto No-show after 30m | FR-CHK-01..05 | P0 | Check-in routes, CheckInRecord, No-show job | Pending |
| REQ-015 | Transactional email & in-app notifications with idempotency keys, 3x retry over 30m, 24h & 2h reminders | FR-NOT-01..04 | P0/P1 | Notification outbox, Email adapter, Reminder job | Pending |
| REQ-016 | My Registrations (Upcoming/Past) & Organizer post-event summary + KPI reporting | FR-HIST-01..02, FR-RPT-01..03 | P0 | History & Reporting aggregation endpoints | Pending |
| REQ-017 | Freemium plan limits enforcement (monthly publish limit, max seats, max team members) — never block students/participants | FR-PLAN-01..02 | P0 | Entitlements service, PlanConfig model | Pending |
| REQ-018 | Support ticket submission with workshop context & reference number | FR-SUP-01 | P0 | SupportTicket model & API | Pending |
| REQ-019 | Platform Admin: institution onboarding, organizer suspend/reactivate, user search/session reset, workshop unpublish/moderation, immutable audit logs | FR-ADM-01..06 | P0/P1 | Admin routes, AuditLog append-only collection | Pending |
| REQ-020 | Faculty approval queue (approve/reject with reason) & institution overview | FR-APR-01..03 | P1 | Approval routes (aligned with frontend screen) | Pending |
