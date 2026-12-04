export type UserRole =
  | 'visitor'
  | 'student'
  | 'participant'
  | 'organizer'
  | 'committee'
  | 'volunteer'
  | 'faculty'
  | 'admin';

export type ScreenId =
  | 'discovery'
  | 'workshop-detail'
  | 'my-registrations'
  | 'organizer-dashboard'
  | 'create-workshop'
  | 'venue-checkin'
  | 'faculty-approval'
  | 'admin-console'
  | 'auth'
  | 'profile'
  | 'help';

export interface RouteState {
  screen: ScreenId;
  workshopId?: string;
  redirectAfterAuth?: RouteState;
  supportWorkshopId?: string;
}

export interface User {
  id: string;
  name: string;
  initials: string;
  email: string;
  verified: boolean;
  role: UserRole;
  institutionId?: string;
  institutionName: string;
  courseYear: string;
  phone: string;
  remindersEnabled: boolean;
  status: 'Active' | 'Suspended' | 'Deleted';
  deletionRequested?: boolean;
}

export interface Institution {
  id: string;
  name: string;
  city: string;
  facultyApprovalRequired: boolean;
  facultyApproverName: string;
  status: 'Active' | 'Suspended';
  activeOrganizers: number;
}

export interface Organization {
  id: string;
  name: string;
  type: 'club' | 'institution' | 'other';
  institutionId?: string;
  description: string;
  contactEmail: string;
  plan: 'free' | 'premium';
  status: 'Active' | 'Suspended';
}

export interface TeamMember {
  id: string;
  orgId: string;
  name: string;
  email: string;
  role: 'organizer' | 'committee' | 'volunteer';
  status: 'Active' | 'Invited' | 'Revoked';
  assignedWorkshopIds: string[];
  canRemoveRegistrants?: boolean;
}

export type WorkshopStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Approved'
  | 'Published'
  | 'Registration Closed'
  | 'Completed'
  | 'Cancelled'
  | 'Rejected';

export type WorkshopCategory =
  | 'Hardware & IoT'
  | 'Design & UX'
  | 'AI & Data'
  | 'Systems & Cloud';

export type WorkshopEligibility = 'Open to All' | 'Campus Only';

export interface WorkshopAgendaItem {
  time: string;
  title: string;
  subtitle: string;
}

export interface CustomQuestion {
  id: string;
  label: string;
  required: boolean;
}

export interface Workshop {
  id: string;
  orgId: string;
  orgName: string;
  orgInitials: string;
  hostName: string;
  institutionId: string;
  institutionName: string;
  title: string;
  description: string;
  category: WorkshopCategory;
  eligibility: WorkshopEligibility;
  mode: 'In-person' | 'In-person + Stream Link';
  meetingLink?: string;
  startIso: string;
  endIso: string;
  regCloseIso: string;
  dateLabel: string;
  timeLabel: string;
  dayGroup: string;
  weekBucket: 'this_week' | 'next_week' | 'all';
  venue: string;
  venueDetail: string;
  capacity: number;
  baseOccupiedCount: number; // Historical/external confirmed count not in individual demo rows
  baseWaitlistCount: number;
  baseCheckedInCount: number;
  waitlistEnabled: boolean;
  waitlistOfferHours: number;
  waitlistLimit: number;
  status: WorkshopStatus;
  cancelReason?: string;
  approvalNote?: string;
  submittedAgo?: string;
  version: number;
  coverImage?: string;
  whatWeProvide?: string;
  whatToBring?: string;
  agenda?: WorkshopAgendaItem[];
  customQuestions?: CustomQuestion[];
  flaggedReason?: string;
}

export type RegistrationStatus =
  | 'Confirmed'
  | 'Waitlisted'
  | 'Offered'
  | 'Pending Organizer Approval'
  | 'Cancelled'
  | 'Rejected'
  | 'Removed'
  | 'Expired'
  | 'Attended'
  | 'No-show';

export interface Registration {
  id: string;
  workshopId: string;
  userId: string;
  userName: string;
  userEmail: string;
  affiliation: string;
  status: RegistrationStatus;
  checkInCode: string;
  registeredAt: string;
  checkedInAt?: string;
  checkedInBy?: string;
  waitlistPosition?: number;
  offerExpiresLabel?: string;
  customAnswers?: Record<string, string>;
  source?: 'self' | 'added by organizer';
  removalReason?: string;
  isPast?: boolean;
  pastMeta?: string;
}

export interface AuditLogEntry {
  id: string;
  timestampUtc: string;
  actor: string;
  actorRole: string;
  action: string;
  entity: string;
  detail: string;
  reason?: string;
}

export interface SupportTicket {
  id: string;
  ref: string;
  userId: string;
  workshopId?: string;
  workshopTitle?: string;
  description: string;
  createdAt: string;
  status: 'Open' | 'Resolved';
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  body: string;
  timestamp: string;
  read: boolean;
  workshopId?: string;
}

export interface PlanConfig {
  freeMonthlyPublishLimit: number;
  freeMaxSeatsPerWorkshop: number;
  freeMaxTeamMembers: number;
  defaultWaitlistLimit: number;
  defaultOfferWindowHours: number;
}

export interface BroadcastMessage {
  id: string;
  workshopId: string;
  audience: string;
  message: string;
  sentAt: string;
  sender: string;
}
