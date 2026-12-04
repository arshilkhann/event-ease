# Error Handling Standard

All API errors flow through a centralized `AppError` hierarchy and `errorHandler` middleware.

## Standard Error Response Shape
```json
{
  "success": false,
  "message": "Human-readable error message",
  "code": "MACHINE_READABLE_CODE",
  "errors": [
    { "field": "email", "message": "Invalid email format" }
  ],
  "requestId": "req_abc123"
}
```
(`errors` is included on validation failures; stack traces are never returned in production.)

## Standard Error Codes & Statuses
- `VALIDATION_ERROR` (400 / 422)
- `UNAUTHORIZED` (401)
- `ACCOUNT_LOCKED` (423 / 429)
- `EMAIL_NOT_VERIFIED` (403)
- `FORBIDDEN` (403)
- `NOT_FOUND` (404)
- `CONFLICT` / `STALE_VERSION` / `DUPLICATE_REGISTRATION` (409)
- `WORKSHOP_FULL` / `REGISTRATION_CLOSED` / `PLAN_LIMIT_REACHED` (409 / 403)
- `RATE_LIMIT_EXCEEDED` (429)
- `INTERNAL_ERROR` (500)
