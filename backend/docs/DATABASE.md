# Database Schema & Indexing

## Platform Collections (no `orgId`)
1. **User**: `_id`, `name`, `initials`, `email` (unique), `passwordHash`, `verified`, `role`, `institutionId`, `institutionName`, `courseYear`, `phone`, `remindersEnabled`, `status` (`Active|Suspended|Deleted`), `deletionRequested`, `failedLoginAttempts`, `lockUntil`, `termsAcceptedAt`, `createdAt`, `updatedAt`.
2. **Session**: `_id`, `userId` (index), `refreshTokenHash` (unique), `expiresAt` (TTL index), `revokedAt`, `userAgent`, `ip`.
3. **VerificationToken**: `_id`, `userId`, `type` (`email_verify|password_reset|team_invite`), `tokenHash` (unique), `expiresAt` (TTL), `usedAt`, `metadata`.
4. **Institution**: `_id`, `name`, `city`, `facultyApprovalRequired`, `facultyApproverName`, `status`, `createdAt`.
5. **Organization**: `_id`, `name`, `city`, `type`, `institutionId`, `ownerUserId`, `description`, `contactEmail`, `plan` (`free|premium`), `status`. Unique index `(nameLower, cityLower)`.
6. **TeamMembership**: `_id`, `orgId` (index), `userId` (index), `email`, `name`, `role` (`organizer|committee|volunteer`), `status` (`Invited|Active|Revoked|Expired`), `assignedWorkshopIds`, `canRemoveRegistrants`, `expiresAt`.
7. **PlanConfig**: `_id`, `key` (`default`), `freeMonthlyPublishLimit`, `freeMaxSeatsPerWorkshop`, `freeMaxTeamMembers`, `defaultWaitlistLimit`, `defaultOfferWindowHours`.
8. **AuditLog**: `_id`, `timestampUtc` (index), `actorId`, `actorName`, `actorRole`, `action` (index), `entityType`, `entityId`, `previousValues`, `newValues`, `reason`, `requestId`, `ip`. (Append-only).
9. **SupportTicket**: `_id`, `ref` (unique), `userId`, `workshopId`, `workshopTitle`, `description`, `status` (`Open|In Progress|Resolved`), `createdAt`.
10. **AnalyticsEvent**: `_id`, `eventName`, `userId`, `role`, `sessionId`, `properties`, `timestampUtc`.

## Tenant-Scoped Collections (`orgId` required on every document)
11. **Workshop**: `_id`, `orgId` (index), `orgName`, `orgInitials`, `hostName`, `institutionId`, `institutionName`, `title`, `description`, `category`, `eligibility`, `mode`, `meetingLink`, `startIso` (index), `endIso`, `regCloseIso`, `venue`, `venueDetail`, `capacity`, `seatsUsed` (atomic counter), `waitlistEnabled`, `waitlistOfferHours`, `waitlistLimit`, `status` (index), `cancelReason`, `approvalNote`, `version` (optimistic locking), `whatWeProvide`, `whatToBring`, `agenda`, `customQuestions`, `flaggedReason`, `publishedAt`.
12. **Registration**: `_id`, `orgId` (index), `workshopId` (index), `userId` (index), `userName`, `userEmail`, `affiliation`, `status` (index), `checkInCode` (unique sparse/partial), `registeredAt`, `checkedInAt`, `checkedInBy`, `waitlistPosition`, `offerExpiresAt`, `customAnswers`, `source`, `removalReason`, `idempotencyKey`.
    - Partial unique index on `(workshopId, userId)` where `status` in `['Confirmed', 'Offered', 'Waitlisted', 'Attended', 'Pending Organizer Approval']`.
13. **CheckInRecord**: `_id`, `orgId`, `workshopId`, `registrationId`, `userId`, `method` (`code|qr|search|manual`), `checkedInBy`, `checkedInAt`, `revertedAt`.
14. **Notification**: `_id`, `orgId`, `userId` (index), `workshopId`, `type`, `title`, `body`, `channel` (`in_app|email`), `status` (`Queued|Sent|Failed`), `retryCount`, `idempotencyKey` (unique), `read`, `createdAt`.
15. **BroadcastMessage**: `_id`, `orgId`, `workshopId`, `audience`, `message`, `senderId`, `senderName`, `sentAt`.
