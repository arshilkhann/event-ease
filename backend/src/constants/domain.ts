export const ROLES = [
  'student',
  'participant',
  'organizer',
  'committee',
  'volunteer',
  'faculty',
  'admin',
] as const;
export type UserRole = (typeof ROLES)[number];

export const WORKSHOP_STATUSES = [
  'Draft',
  'Pending Approval',
  'Approved',
  'Published',
  'Registration Closed',
  'Completed',
  'Cancelled',
  'Rejected',
] as const;
export type WorkshopStatus = (typeof WORKSHOP_STATUSES)[number];

export const WORKSHOP_CATEGORIES = [
  'Hardware & IoT',
  'Design & UX',
  'AI & Data',
  'Systems & Cloud',
] as const;
export type WorkshopCategory = (typeof WORKSHOP_CATEGORIES)[number];

export const WORKSHOP_ELIGIBILITIES = ['Open to All', 'Campus Only'] as const;
export type WorkshopEligibility = (typeof WORKSHOP_ELIGIBILITIES)[number];

export const WORKSHOP_MODES = ['In-person', 'In-person + Stream Link'] as const;
export type WorkshopMode = (typeof WORKSHOP_MODES)[number];

export const REGISTRATION_STATUSES = [
  'Confirmed',
  'Waitlisted',
  'Offered',
  'Pending Organizer Approval',
  'Cancelled',
  'Rejected',
  'Removed',
  'Expired',
  'Attended',
  'No-show',
] as const;
export type RegistrationStatus = (typeof REGISTRATION_STATUSES)[number];

export const SEAT_HOLDING_STATUSES: RegistrationStatus[] = ['Confirmed', 'Offered', 'Attended'];
export const ACTIVE_REGISTRATION_STATUSES: RegistrationStatus[] = [
  'Confirmed',
  'Offered',
  'Waitlisted',
  'Attended',
  'Pending Organizer Approval',
];
