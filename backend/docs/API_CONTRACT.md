# API Contract (`/api/v1`)

All responses use `{ success: true, data: ... }` or `{ success: false, message, code, errors?, requestId }`.

## Health
- `GET /api/v1/health` (Public) — Liveness & DB status.

## Auth (`/api/v1/auth`)
- `POST /api/v1/auth/register` (Public, rate-limited) — `{ name, email, password, roleIntent }` -> `201 { user, verificationToken? (dev) }`
- `POST /api/v1/auth/verify-email` (Public) — `{ token }` -> `200 { verified: true }`
- `POST /api/v1/auth/resend-verification` (Auth, rate-limited 3/hr) -> `200`
- `POST /api/v1/auth/login` (Public, rate-limited) — `{ email, password }` -> `200 { user, accessToken }` + HTTP-only cookies
- `POST /api/v1/auth/refresh` (Cookie) -> `200 { accessToken }`
- `POST /api/v1/auth/logout` (Auth) -> `204`
- `POST /api/v1/auth/forgot-password` (Public, rate-limited) — `{ email }` -> `200`
- `POST /api/v1/auth/reset-password` (Public) — `{ token, newPassword }` -> `200`
- `GET /api/v1/auth/me` (Auth) -> `200 { user, organization? }`

## Users & Organizations
- `PATCH /api/v1/users/me` (Auth) — Update `name, phone, institutionName, courseYear, remindersEnabled` -> `200 { user }`
- `POST /api/v1/users/me/deletion-request` (Auth) -> `200`
- `GET /api/v1/users/me/notifications` (Auth) -> `200 { notifications }`
- `PATCH /api/v1/users/me/notifications/read` (Auth) -> `200`
- `POST /api/v1/organizations` (Auth: organizer) — Create/complete onboarding -> `201 { organization }`
- `PATCH /api/v1/organizations/:orgId` (Auth: organizer owner) -> `200 { organization }`
- `GET /api/v1/organizations/:orgId/plan` (Auth: organizer) -> `200 { plan, usage, limits }`

## Discovery (Public)
- `GET /api/v1/workshops` (Public, optional Auth) — Query: `q, category, mode, availability, dateRange, page, limit` -> `200 { workshops, pagination }`
- `GET /api/v1/workshops/:id` (Public, optional Auth) -> `200 { workshop, myRegistration? }`

## Organizer & Team Workshops (`/api/v1/organizer/workshops`)
- `GET /api/v1/organizer/workshops` (Auth: organizer/committee/volunteer) -> `200 { workshops, counts }`
- `GET /api/v1/organizer/workshops/:id` (Auth: organizer/committee/volunteer) -> `200 { workshop }`
- `POST /api/v1/organizer/workshops` (Auth: organizer/committee) — Create Draft -> `201 { workshop }`
- `PATCH /api/v1/organizer/workshops/:id` (Auth: organizer/committee, optimistic `version`) -> `200 { workshop }`
- `POST /api/v1/organizer/workshops/:id/publish` (Auth: organizer/committee, verified, org onboarded) -> `200 { workshop }`
- `POST /api/v1/organizer/workshops/:id/cancel` (Auth: organizer only) — `{ reason }` -> `200 { workshop }`
- `POST /api/v1/organizer/workshops/:id/toggle-registration` (Auth: organizer/committee) -> `200 { workshop }`
- `POST /api/v1/organizer/workshops/:id/duplicate` (Auth: organizer/committee) -> `201 { workshop }`
- `PATCH /api/v1/organizer/workshops/:id/capacity` (Auth: organizer/committee) — `{ capacity }` -> `200 { workshop, promotedCount }`
- `GET /api/v1/organizer/workshops/:id/summary` (Auth: organizer/committee/faculty) -> `200 { summary }`

## Registrations & Waitlist
- `POST /api/v1/workshops/:workshopId/registrations` (Auth, verified) — `{ customAnswers?, idempotencyKey? }` -> `201 { registration }` (or `409 WORKSHOP_FULL`)
- `POST /api/v1/workshops/:workshopId/waitlist` (Auth, verified) -> `201 { registration }`
- `GET /api/v1/registrations/me` (Auth) -> `200 { upcoming, past }`
- `POST /api/v1/registrations/:id/cancel` (Auth: owner) -> `200 { registration }`
- `POST /api/v1/registrations/:id/confirm-offer` (Auth: owner) -> `200 { registration }`
- `POST /api/v1/registrations/:id/decline-offer` (Auth: owner) -> `200 { registration }`
- `GET /api/v1/organizer/workshops/:id/registrations` (Auth: organizer/committee/volunteer[limited]) -> `200 { registrations, counts, pagination }`
- `POST /api/v1/organizer/registrations/:id/remove` (Auth: organizer/committee[with permission]) — `{ reason }` -> `200`
- `POST /api/v1/organizer/workshops/:id/registrations/manual` (Auth: organizer/committee) — `{ name, email }` -> `201`
- `GET /api/v1/organizer/workshops/:id/registrations/export` (Auth: organizer/committee, NOT volunteer) -> `text/csv`
- `POST /api/v1/organizer/workshops/:id/broadcast` (Auth: organizer/committee) — `{ audience, message }` -> `201`

## Team & Check-in
- `GET /api/v1/organizer/team` (Auth: organizer) -> `200 { members }`
- `POST /api/v1/organizer/team/invite` (Auth: organizer) — `{ email, name, role, assignedWorkshopIds? }` -> `201`
- `POST /api/v1/team/accept-invite` (Auth) — `{ token }` -> `200`
- `DELETE /api/v1/organizer/team/:memberId` (Auth: organizer) -> `200`
- `POST /api/v1/checkin/workshops/:workshopId/scan` (Auth: organizer/committee/volunteer) — `{ code, method }` -> `200 { status, registration?, message }`
- `POST /api/v1/checkin/registrations/:id/mark` (Auth: organizer/committee/volunteer) -> `200`
- `POST /api/v1/checkin/registrations/:id/unmark` (Auth: organizer/committee) -> `200`

## Faculty, Admin & Support
- `GET /api/v1/faculty/workshops` (Auth: faculty) -> `200 { queue, institutionWorkshops }`
- `POST /api/v1/faculty/workshops/:id/decision` (Auth: faculty) — `{ decision: 'approve'|'reject', note }` -> `200`
- `POST /api/v1/workshops/:id/flag` (Auth) — `{ reason }` -> `200`
- `POST /api/v1/support/tickets` (Auth) — `{ workshopId?, description }` -> `201 { ticket }`
- `GET /api/v1/admin/overview` (Auth: admin) -> `200 { kpis, institutions, users, flaggedWorkshops, auditLogs, planConfig }`
- `POST /api/v1/admin/institutions` (Auth: admin) -> `201 { institution }`
- `PATCH /api/v1/admin/institutions/:id` (Auth: admin) -> `200 { institution }`
- `PATCH /api/v1/admin/users/:id/status` (Auth: admin) — `{ status, reason }` -> `200`
- `POST /api/v1/admin/users/:id/reset-sessions` (Auth: admin) -> `200`
- `POST /api/v1/admin/workshops/:id/unpublish` (Auth: admin) — `{ reason }` -> `200`
- `PATCH /api/v1/admin/plan-config` (Auth: admin) -> `200 { planConfig }`
- `GET /api/v1/admin/audit-logs` (Auth: admin) -> `200 { auditLogs }`
