# Validation Rules

All untrusted input is validated with Zod before reaching controllers/services.

- **Auth**:
  - `name`: string, trimmed, 2–80 chars.
  - `email`: valid email, lowercased, trimmed.
  - `password`: min 8 chars, at least 1 letter and 1 digit.
  - `roleIntent`: enum `['student', 'participant', 'organizer']`.
- **Profile**:
  - `phone`: optional; when non-empty, numeric 7–15 digits.
  - `email` changes blocked in MVP.
- **Organization**:
  - `name`: required, 2–100 chars, unique per city (case-insensitive).
  - `type`: enum `['club', 'institution', 'other']`.
  - `contactEmail`: valid email.
- **Workshop**:
  - `title`: 5–120 chars.
  - `description`: up to 5,000 chars.
  - `category`: enum `['Hardware & IoT', 'Design & UX', 'AI & Data', 'Systems & Cloud']`.
  - `eligibility`: enum `['Open to All', 'Campus Only']`.
  - `mode`: enum `['In-person', 'In-person + Stream Link']`.
  - `capacity`: integer 1–1,000 (capped by plan limit for free tier).
  - Cross-field: `endIso > startIso`, `regCloseIso <= startIso`.
- **Check-in / Registration / Support**:
  - `reason` required for workshop cancel, registration removal, faculty rejection, admin unpublish.
  - `broadcast.message`: max 2,000 chars.
  - `customQuestions`: max 5 items.
