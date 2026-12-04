# Business Rules

- **BR-001 (Email Verification Gate)**: Unverified users cannot register for workshops or publish workshops. Verification links are single-use, valid 24h; resend limited to 3/hour/account.
- **BR-002 (Account Lockout)**: 5 consecutive failed login attempts lock the account for 15 minutes.
- **BR-003 (Organizer Onboarding Gate)**: An organizer must complete their organization profile (name, type, contact email; name unique per city case-insensitive) before publishing their first workshop.
- **BR-004 (Seat Count Rule)**: `seatsUsed = count(Confirmed + Offered + Attended)`. `seatsRemaining = max(0, capacity - seatsUsed)`.
- **BR-005 (Zero Overbooking & Idempotency)**: A user can have at most one active registration (`Confirmed`, `Offered`, `Waitlisted`, `Attended`, `Pending Organizer Approval`) per workshop. Concurrent last-seat claims allow only one `Confirmed`.
- **BR-006 (Workshop Eligibility)**: `Campus Only` workshops only allow users whose `institutionId` matches the workshop's `institutionId`.
- **BR-007 (Capacity Lowering Guard)**: Capacity cannot be lowered below current `seatsUsed`. Increasing capacity by `N` auto-offers seats to the first `N` FIFO waitlisted users.
- **BR-008 (Waitlist FIFO & Offer Window)**: Waitlist is FIFO up to `waitlistLimit` (default 50). Released seats offer to the first `Waitlisted` user (`Offered`) for `waitlistOfferHours` (default 24h, capped at `regCloseIso` / `startIso`). Expired offers cascade to the next user.
- **BR-009 (Cancellation Cut-off)**: Participants can cancel before `startIso` (or configured cut-off); releasing a `Confirmed`/`Offered` seat immediately triggers waitlist promotion.
- **BR-010 (Workshop Lifecycle & Optimistic Concurrency)**: Edits to published workshops check `version` (rejecting stale writes with `409 Conflict`). Date/time/venue changes notify active registrants and audit-log the diff. Cancelling a workshop is irreversible, requires a reason, cancels all active registrations, and notifies registrants.
- **BR-011 (Faculty Approval)**: When institution `facultyApprovalRequired` is true, publishing sets status to `Pending Approval`. Faculty can `approve` (publishes) or `reject` (requires reason, returns to `Draft`).
- **BR-012 (Team Delegation & Volunteer Expiry)**: Committee members can manage assigned workshops but cannot cancel workshops, delete org, change plan, or manage team. Volunteers only access check-in & limited attendee fields (`name`, `status`) and lose access 24h after workshop end.
- **BR-013 (Check-in Window & Codes)**: Check-in codes are unique >=8-char non-guessable strings, invalid after cancellation/removal. Check-in opens 60m before `startIso`. After `endIso + 30m`, un-checked `Confirmed` registrants transition to `No-show`.
- **BR-014 (Freemium Plan Limits)**: Free tier enforces `freeMonthlyPublishLimit` (3/month), `freeMaxSeatsPerWorkshop` (100), `freeMaxTeamMembers` (2). Limits never block students/participants or delete existing workshops/registrations.
- **BR-015 (Audit Immutability)**: Sensitive actions (`(S)` in Section 15 of PRD) write append-only `AuditLog` entries. Admins can read/filter audit logs but never edit or delete them.
