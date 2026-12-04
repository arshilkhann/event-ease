# System Architecture

Derived from `Architecture.pdf` and `Event_Ease_PRD.pdf`.

## High-Level Topology
- **Clients**: React Web App (`workshop/zip`) + Admin Console + Email Deep Links (verify, invite, offer).
- **Edge & Security**: CDN, WAF/Bot Guard, Load Balancer (TLS 1.2+ termination, health checks).
- **Application Tier (Private, Stateless)**:
  - **API Service (`Node.js` + `Express`)**: Modular monolith exposing `/api/v1/*`.
  - **Worker Process (same codebase)**: Scheduler (auto-close, no-show, reminders), Offer Expiry (waitlist cascade), Email Sender (retry + DLQ), Outbox Relay.
- **Data & Messaging**:
  - **MongoDB**: Platform collections (shared, no `orgId`) + Tenant collections (`orgId` required on every document).
  - **Redis**: Cache, rate-limit store, job queues (with in-memory fallback for local dev when Redis is absent).
  - **Object Storage (P1)**: Cover images & org logos.
- **External Services**: Transactional Email Service, Analytics Platform, Error Tracking.

## Request Pipeline
```text
Client Request
  -> Request ID & Structured Logger
  -> Rate Limiter & Security Headers (Helmet, CORS)
  -> AuthN Middleware (HTTP-only cookie / Bearer JWT -> User + Session check)
  -> Tenant Context Middleware (Membership lookup -> orgId + role)
  -> AuthZ Middleware (RBAC + Object-level permission)
  -> Zod Validation Middleware
  -> Controller (HTTP req/res, status codes)
  -> Service (Business rules, transactions, audit & outbox emission)
  -> Scoped Repository (injects orgId filter/write for tenant collections)
  -> MongoDB
```

## Multi-Tenant Isolation
- **Platform Collections (no `orgId`)**: `users`, `sessions`, `institutions`, `organizations`, `teamMemberships`, `planConfigs`, `auditLogs`, `supportTickets`, `analyticsEvents`.
- **Tenant Collections (`orgId` required)**: `workshops`, `registrations`, `checkInRecords`, `approvalDecisions`, `notifications`, `broadcastMessages`.
- **Sanctioned Exceptions to `orgId` Scoping**:
  1. Public workshop discovery (`Published` workshops, no PII).
  2. Student/Participant `My Registrations` (filtered strictly by `userId`).
  3. Platform Admin moderation & Faculty institution-wide oversight (scoped by `institutionId`).
