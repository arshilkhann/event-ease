import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../utils/api';
import {
  DEMO_USERS,
  INITIAL_AUDIT_LOGS,
  INITIAL_INSTITUTIONS,
  INITIAL_NOTIFICATIONS,
  INITIAL_ORGANIZATIONS,
  INITIAL_PLAN_CONFIG,
  INITIAL_REGISTRATIONS,
  INITIAL_TEAM_MEMBERS,
  INITIAL_TICKETS,
  INITIAL_WORKSHOPS,
} from '../data/seedData';
import {
  AuditLogEntry,
  BroadcastMessage,
  Institution,
  NotificationItem,
  Organization,
  PlanConfig,
  Registration,
  RouteState,
  SupportTicket,
  TeamMember,
  User,
  Workshop,
  WorkshopCategory,
  WorkshopEligibility,
} from '../types/eventEase';
import {
  downloadAttendanceCsv,
  downloadRegistrationsCsv,
  formatUtcTimestamp,
  generateCheckInCode,
  getWorkshopMetrics,
  normalizeCheckInPayload,
} from '../utils/eventEaseHelpers';

interface ActionResult {
  ok: boolean;
  message: string;
  code?: string;
}

interface EventEaseContextValue {
  route: RouteState;
  navigate: (next: RouteState) => void;
  currentUser: User | null;
  users: User[];
  institutions: Institution[];
  organizations: Organization[];
  teamMembers: TeamMember[];
  workshops: Workshop[];
  registrations: Registration[];
  auditLogs: AuditLogEntry[];
  notifications: NotificationItem[];
  tickets: SupportTicket[];
  planConfig: PlanConfig;
  broadcasts: BroadcastMessage[];
  offlineMode: boolean;
  offlineCheckInQueue: { code: string; workshopId: string; timestamp: string }[];
  toastMessage: string | null;
  showToast: (msg: string) => void;

  // Auth actions
  signInWithEmail: (email: string, password: string) => Promise<ActionResult>;
  signInAsDemoPersona: (userId: string) => void;
  signUpAccount: (payload: {
    name: string;
    email: string;
    password: string;
    roleIntent: 'student' | 'organizer';
  }) => Promise<ActionResult>;
  verifyCurrentUserEmail: () => void;
  signOut: () => void;

  // Profile & Org actions
  updateUserProfile: (updates: Partial<User>) => ActionResult;
  requestAccountDeletion: () => void;
  updateOrganizationProfile: (orgId: string, updates: Partial<Organization>) => ActionResult;
  upgradeOrganizationPlan: (orgId: string) => void;

  // Registration & Waitlist actions
  registerForWorkshop: (
    workshopId: string,
    customAnswers?: Record<string, string>
  ) => ActionResult;
  joinWaitlist: (workshopId: string) => ActionResult;
  cancelRegistration: (registrationId: string) => ActionResult;
  confirmWaitlistOffer: (registrationId: string) => ActionResult;
  declineWaitlistOffer: (registrationId: string) => ActionResult;

  // Organizer actions
  saveOrPublishWorkshop: (
    payload: {
      id?: string;
      title: string;
      category: WorkshopCategory;
      eligibility: WorkshopEligibility;
      description: string;
      startIso: string;
      endIso: string;
      regCloseIso?: string;
      venue: string;
      venueDetail?: string;
      capacity: number;
      waitlistEnabled: boolean;
      waitlistOfferHours: number;
      whatWeProvide?: string;
      whatToBring?: string;
      agenda?: { time: string; title: string; subtitle: string }[];
      customQuestions?: { id: string; label: string; required: boolean }[];
    },
    mode: 'draft' | 'publish'
  ) => ActionResult & { workshopId?: string };
  duplicateWorkshop: (workshopId: string) => ActionResult;
  toggleWorkshopRegistrationOpen: (workshopId: string) => ActionResult;
  cancelWorkshop: (workshopId: string, reason: string) => ActionResult;
  adjustWorkshopCapacity: (workshopId: string, newCapacity: number) => ActionResult;
  removeRegistrant: (registrationId: string, reason: string) => ActionResult;
  offerSeatToWaitlisted: (registrationId: string) => ActionResult;
  addRegistrantOnBehalf: (workshopId: string, name: string, email: string) => ActionResult;
  sendBroadcast: (workshopId: string, audience: string, message: string) => ActionResult;
  exportWorkshopCsv: (workshopId: string) => void;
  exportAttendanceCsv: (workshopId: string, onlyPresent?: boolean) => void;
  inviteTeamMember: (email: string, name: string, role: 'committee' | 'volunteer') => ActionResult;
  revokeTeamMember: (memberId: string) => void;

  // Check-in actions
  checkInByCode: (
    workshopId: string,
    rawCode: string,
    method?: 'code' | 'qr'
  ) => { status: 'success' | 'already' | 'wrong_workshop' | 'invalid' | 'queued'; title: string; desc: string };
  checkInRegistrationRow: (registrationId: string, manualOverride?: boolean) => ActionResult;
  unmarkCheckIn: (registrationId: string) => ActionResult;
  setOfflineMode: (offline: boolean) => void;
  syncOfflineQueue: () => void;

  // Faculty actions
  decideApproval: (workshopId: string, decision: 'approve' | 'reject', note: string) => ActionResult;

  // Admin actions
  onboardInstitution: (name: string, city: string, facultyApprovalRequired: boolean, approverName: string) => ActionResult;
  toggleInstitutionStatus: (institutionId: string) => void;
  toggleInstitutionApprovalSetting: (institutionId: string) => void;
  adminUnpublishWorkshop: (workshopId: string, reason: string) => void;
  flagWorkshop: (workshopId: string, reason: string) => void;
  updatePlanConfig: (next: PlanConfig) => void;

  // Support & Notifications
  submitSupportTicket: (workshopId: string | undefined, description: string) => SupportTicket;
  markNotificationsRead: () => void;
  resetDemoData: () => void;
}

const EventEaseContext = createContext<EventEaseContextValue | null>(null);

const STORAGE_KEY = 'event_ease_state_v1';

export const EventEaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [route, setRoute] = useState<RouteState>(() => {
    const hash = window.location.hash.replace(/^#/, '');
    if (hash.startsWith('workshop/')) {
      return { screen: 'workshop-detail', workshopId: hash.replace('workshop/', '') };
    }
    const validScreens = [
      'discovery',
      'my-registrations',
      'organizer-dashboard',
      'create-workshop',
      'venue-checkin',
      'faculty-approval',
      'admin-console',
      'auth',
      'profile',
      'help',
    ];
    if (validScreens.includes(hash)) {
      return { screen: hash as RouteState['screen'] };
    }
    return { screen: 'discovery' };
  });

  const [users, setUsers] = useState<User[]>(DEMO_USERS);
  const [currentUserId, setCurrentUserId] = useState<string | null>('user_aarav');
  const [institutions, setInstitutions] = useState<Institution[]>(INITIAL_INSTITUTIONS);
  const [organizations, setOrganizations] = useState<Organization[]>(INITIAL_ORGANIZATIONS);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>(INITIAL_TEAM_MEMBERS);
  const [workshops, setWorkshops] = useState<Workshop[]>(INITIAL_WORKSHOPS);
  const [registrations, setRegistrations] = useState<Registration[]>(INITIAL_REGISTRATIONS);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(INITIAL_AUDIT_LOGS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [tickets, setTickets] = useState<SupportTicket[]>(INITIAL_TICKETS);
  const [planConfig, setPlanConfig] = useState<PlanConfig>(INITIAL_PLAN_CONFIG);
  const [broadcasts, setBroadcasts] = useState<BroadcastMessage[]>([]);
  const [offlineMode, setOfflineMode] = useState(false);
  const [offlineCheckInQueue, setOfflineCheckInQueue] = useState<
    { code: string; workshopId: string; timestamp: string }[]
  >([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState<Record<string, number>>({});

  // Hydrate optional persisted state
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.workshops) setWorkshops(parsed.workshops);
        if (parsed.registrations) setRegistrations(parsed.registrations);
        if (parsed.auditLogs) setAuditLogs(parsed.auditLogs);
        if (parsed.institutions) setInstitutions(parsed.institutions);
        if (parsed.organizations) setOrganizations(parsed.organizations);
        if (parsed.teamMembers) setTeamMembers(parsed.teamMembers);
        if (parsed.users) setUsers(parsed.users);
        if (parsed.tickets) setTickets(parsed.tickets);
        if (parsed.planConfig) setPlanConfig(parsed.planConfig);
        if (parsed.currentUserId !== undefined) setCurrentUserId(parsed.currentUserId);
      }
    } catch {
      // Ignore malformed storage
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          workshops,
          registrations,
          auditLogs,
          institutions,
          organizations,
          teamMembers,
          users,
          tickets,
          planConfig,
          currentUserId,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [workshops, registrations, auditLogs, institutions, organizations, teamMembers, users, tickets, planConfig, currentUserId]);

  // Sync browser hash navigation
  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash.replace(/^#/, '');
      if (hash.startsWith('workshop/')) {
        setRoute({ screen: 'workshop-detail', workshopId: hash.replace('workshop/', '') });
      } else if (hash) {
        setRoute({ screen: hash as RouteState['screen'] });
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = (next: RouteState) => {
    setRoute(next);
    if (next.screen === 'workshop-detail' && next.workshopId) {
      window.location.hash = `workshop/${next.workshopId}`;
    } else if (next.screen === 'discovery') {
      window.location.hash = 'discovery';
    } else {
      window.location.hash = next.screen;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const currentUser = users.find((u) => u.id === currentUserId) || null;

  const appendAudit = (actor: string, actorRole: string, action: string, entity: string, detail: string, reason?: string) => {
    setAuditLogs((prev) => [
      {
        id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestampUtc: formatUtcTimestamp(),
        actor,
        actorRole,
        action,
        entity,
        detail,
        reason,
      },
      ...prev,
    ]);
  };

  const pushNotification = (userId: string, title: string, body: string, workshopId?: string) => {
    setNotifications((prev) => [
      {
        id: `notif_${Date.now()}`,
        userId,
        title,
        body,
        timestamp: 'Just now',
        read: false,
        workshopId,
      },
      ...prev,
    ]);
  };

  const signInWithEmail = async (email: string, password: string): Promise<ActionResult> => {
    const normalized = email.trim().toLowerCase();
    if (!normalized || !password) {
      return { ok: false, message: 'Enter both email and password.' };
    }

    // --- Try backend first ---
    const result = await api.post<{ user: User; organization: unknown; accessToken: string }>(
      '/auth/login',
      { email: normalized, password }
    );

    if (result.ok) {
      const backendUser = result.data.user;
      // Merge returned user into local list so the UI sees it immediately
      setUsers((prev) => {
        const idx = prev.findIndex((u) => u.email === backendUser.email);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], ...backendUser };
          return copy;
        }
        return [...prev, backendUser];
      });
      setCurrentUserId(backendUser.id);
      appendAudit(backendUser.email, backendUser.role, 'user_logged_in', backendUser.id, `Session created for ${backendUser.name}`);
      const dest = route.redirectAfterAuth ?? (
        backendUser.role === 'organizer' ? { screen: 'organizer-dashboard' as const } :
        backendUser.role === 'faculty'   ? { screen: 'faculty-approval'   as const } :
        backendUser.role === 'volunteer' ? { screen: 'venue-checkin'      as const } :
        backendUser.role === 'admin'     ? { screen: 'admin-console'      as const } :
                                           { screen: 'discovery'          as const }
      );
      navigate(dest);
      showToast(`Signed in as ${backendUser.name}`);
      return { ok: true, message: 'Signed in' };
    }

    // --- Backend unreachable – fall back to local demo users ---
    if ((failedAttempts[normalized] || 0) >= 5) {
      return { ok: false, message: 'Account temporarily locked for 15 minutes after 5 failed attempts.' };
    }
    const found = users.find((u) => u.email.toLowerCase() === normalized);
    if (!found || password.length < 4) {
      setFailedAttempts((prev) => ({ ...prev, [normalized]: (prev[normalized] || 0) + 1 }));
      return { ok: false, message: result.message || 'Invalid email or password. Please check and try again.' };
    }
    if (found.status === 'Suspended') {
      return { ok: false, message: 'This account has been suspended by platform administration.' };
    }
    setFailedAttempts((prev) => ({ ...prev, [normalized]: 0 }));
    setCurrentUserId(found.id);
    appendAudit(found.email, found.role, 'user_logged_in', found.id, `Session created for ${found.name}`);
    if (route.redirectAfterAuth) {
      navigate(route.redirectAfterAuth);
    } else if (found.role === 'organizer') {
      navigate({ screen: 'organizer-dashboard' });
    } else if (found.role === 'faculty') {
      navigate({ screen: 'faculty-approval' });
    } else if (found.role === 'volunteer') {
      navigate({ screen: 'venue-checkin' });
    } else if (found.role === 'admin') {
      navigate({ screen: 'admin-console' });
    } else {
      navigate({ screen: 'discovery' });
    }
    showToast(`Signed in as ${found.name}`);
    return { ok: true, message: 'Signed in' };
  };

  const signInAsDemoPersona = (userId: string) => {
    const found = users.find((u) => u.id === userId);
    if (!found) return;
    setCurrentUserId(found.id);
    appendAudit(found.email, found.role, 'user_logged_in', found.id, `Switched active workspace to ${found.name} (${found.role})`);
    showToast(`Signed in as ${found.name} (${found.role})`);
    // Always go to the role's home screen
    if (route.redirectAfterAuth) {
      navigate(route.redirectAfterAuth);
    } else if (found.role === 'organizer') {
      navigate({ screen: 'organizer-dashboard' });
    } else if (found.role === 'faculty') {
      navigate({ screen: 'faculty-approval' });
    } else if (found.role === 'volunteer') {
      navigate({ screen: 'venue-checkin' });
    } else if (found.role === 'admin') {
      navigate({ screen: 'admin-console' });
    } else {
      navigate({ screen: 'discovery' });
    }
  };

  const signUpAccount: EventEaseContextValue['signUpAccount'] = async ({
    name,
    email,
    password,
    roleIntent,
  }) => {
    // --- Client-side validation first ---
    if (!name.trim() || name.trim().length < 2) {
      return { ok: false, message: 'Full name must be at least 2 characters.' };
    }
    if (!email.includes('@')) {
      return { ok: false, message: 'Enter a valid email address.' };
    }
    if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
      return { ok: false, message: 'Password must be at least 8 characters and include a letter and a digit.' };
    }

    // --- Call backend to save user in MongoDB ---
    const result = await api.post<{ user: User; verificationToken?: string }>(
      '/auth/register',
      {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        roleIntent,
        institutionName: email.includes('campus.edu')
          ? 'Bengaluru Institute of Technology'
          : 'External Participant',
      }
    );

    if (!result.ok) {
      // Account-exists gets a user-friendly message
      if (result.code === 'ACCOUNT_EXISTS' || (result.message ?? '').toLowerCase().includes('already')) {
        return { ok: false, message: 'If this email is already registered, please use Sign In or Reset Password.' };
      }
      return { ok: false, message: result.message };
    }

    const backendUser = result.data.user;

    // --- Merge into local state so the UI is immediately usable ---
    setUsers((prev) => {
      const exists = prev.some((u) => u.email === backendUser.email);
      return exists ? prev : [...prev, backendUser];
    });
    setCurrentUserId(backendUser.id);
    appendAudit(backendUser.email, backendUser.role, 'user_signed_up', backendUser.id, `Created unverified ${roleIntent} account`);

    return { ok: true, message: 'Verification link sent! Check your inbox (valid 24 hours).' };
  };

  const verifyCurrentUserEmail = () => {
    if (!currentUser) return;
    setUsers((prev) =>
      prev.map((u) => (u.id === currentUser.id ? { ...u, verified: true } : u))
    );
    appendAudit(currentUser.email, currentUser.role, 'email_verified', currentUser.id, 'Email ownership verified');
    showToast('Email verified! You can now register for workshops.');
  };

  const signOut = () => {
    if (currentUser) {
      appendAudit(currentUser.email, currentUser.role, 'user_logged_out', currentUser.id, 'Session invalidated');
    }
    // Clear server-side session cookie (non-blocking)
    api.post('/auth/logout').catch(() => {});
    setCurrentUserId(null);
    navigate({ screen: 'auth' });
    showToast('Signed out');
  };

  const updateUserProfile = (updates: Partial<User>): ActionResult => {
    if (!currentUser) return { ok: false, message: 'Not signed in.' };
    if (updates.name !== undefined && (updates.name.trim().length < 2 || updates.name.trim().length > 80)) {
      return { ok: false, message: 'Name must be between 2 and 80 characters.' };
    }
    if (updates.phone !== undefined && updates.phone.trim() !== '') {
      const digits = updates.phone.replace(/\D/g, '');
      if (digits.length < 7 || digits.length > 15) {
        return { ok: false, message: 'Phone number must contain 7 to 15 digits.' };
      }
    }
    setUsers((prev) =>
      prev.map((u) => (u.id === currentUser.id ? { ...u, ...updates } : u))
    );
    showToast('Profile updated');
    return { ok: true, message: 'Profile updated' };
  };

  const requestAccountDeletion = () => {
    if (!currentUser) return;
    setUsers((prev) =>
      prev.map((u) => (u.id === currentUser.id ? { ...u, deletionRequested: true } : u))
    );
    setRegistrations((prev) =>
      prev.map((r) =>
        r.userId === currentUser.id && !r.isPast && (r.status === 'Confirmed' || r.status === 'Offered' || r.status === 'Waitlisted')
          ? { ...r, status: 'Cancelled' }
          : r
      )
    );
    appendAudit(currentUser.email, currentUser.role, 'account_deletion_requested', currentUser.id, 'Upcoming registrations cancelled; deletion scheduled within 30 days');
    showToast('Account deletion requested; upcoming seats released.');
  };

  const updateOrganizationProfile = (orgId: string, updates: Partial<Organization>): ActionResult => {
    if (updates.name) {
      const dup = organizations.find(
        (o) => o.id !== orgId && o.name.toLowerCase() === updates.name!.trim().toLowerCase()
      );
      if (dup) {
        return { ok: false, message: 'An organization with this name already exists in this city.' };
      }
    }
    setOrganizations((prev) => prev.map((o) => (o.id === orgId ? { ...o, ...updates } : o)));
    if (updates.name) {
      setWorkshops((prev) => prev.map((w) => (w.orgId === orgId ? { ...w, orgName: updates.name! } : w)));
    }
    showToast('Organization profile saved');
    return { ok: true, message: 'Organization profile saved' };
  };

  const upgradeOrganizationPlan = (orgId: string) => {
    setOrganizations((prev) =>
      prev.map((o) => (o.id === orgId ? { ...o, plan: 'premium' } : o))
    );
    appendAudit(currentUser?.email || 'organizer', currentUser?.role || 'organizer', 'plan_upgraded', orgId, 'Upgraded to Premium tier');
    showToast('Organization upgraded to Premium plan');
  };

  const promoteNextWaitlisted = (workshopId: string, regsSnapshot: Registration[]): Registration[] => {
    const ws = workshops.find((w) => w.id === workshopId);
    if (!ws || !ws.waitlistEnabled) return regsSnapshot;
    const nextWaitlisted = regsSnapshot.find(
      (r) => r.workshopId === workshopId && r.status === 'Waitlisted' && !r.isPast
    );
    if (!nextWaitlisted) return regsSnapshot;
    pushNotification(
      nextWaitlisted.userId,
      'Waitlist seat offered',
      `A seat opened in ${ws.title}. Confirm within ${ws.waitlistOfferHours} hours.`,
      ws.id
    );
    return regsSnapshot.map((r) =>
      r.id === nextWaitlisted.id
        ? {
            ...r,
            status: 'Offered',
            offerExpiresLabel: `${ws.waitlistOfferHours}h left to confirm`,
          }
        : r
    );
  };

  const registerForWorkshop = (
    workshopId: string,
    customAnswers?: Record<string, string>
  ): ActionResult => {
    if (!currentUser) {
      navigate({ screen: 'auth', redirectAfterAuth: { screen: 'workshop-detail', workshopId } });
      return { ok: false, message: 'Please sign in to register.' };
    }
    if (!currentUser.verified) {
      return { ok: false, message: 'Please verify your email address before registering.' };
    }
    const ws = workshops.find((w) => w.id === workshopId);
    if (!ws) return { ok: false, message: 'Workshop not found.' };
    if (ws.status === 'Cancelled') return { ok: false, message: 'This workshop has been cancelled.' };
    if (ws.status === 'Registration Closed' || ws.status === 'Completed') {
      return { ok: false, message: 'Registration is closed for this workshop.' };
    }
    if (
      ws.eligibility === 'Campus Only' &&
      currentUser.institutionId !== ws.institutionId &&
      currentUser.role !== 'organizer' &&
      currentUser.role !== 'admin'
    ) {
      return {
        ok: false,
        message: `Eligibility restricted: only ${ws.institutionName} students can register.`,
      };
    }

    // Idempotency check (FR-REG-02)
    const existing = registrations.find(
      (r) =>
        r.workshopId === workshopId &&
        r.userId === currentUser.id &&
        !r.isPast &&
        (r.status === 'Confirmed' || r.status === 'Attended' || r.status === 'Offered')
    );
    if (existing) {
      return {
        ok: true,
        message: 'Already registered.',
        code: existing.checkInCode,
      };
    }

    const metrics = getWorkshopMetrics(ws, registrations);
    if (metrics.isFull) {
      return { ok: false, message: 'This workshop just reached full capacity. Join the waitlist instead.' };
    }

    const code = workshopId === 'ws_esp32' && currentUser.id === 'user_aarav' ? 'EE-8492A' : generateCheckInCode();
    const newReg: Registration = {
      id: `reg_${Date.now()}`,
      workshopId,
      userId: currentUser.id,
      userName: currentUser.name,
      userEmail: currentUser.email,
      affiliation: currentUser.courseYear || 'Student',
      status: 'Confirmed',
      checkInCode: code,
      registeredAt: 'Just now',
      customAnswers,
      source: 'self',
    };
    setRegistrations((prev) => [newReg, ...prev]);
    pushNotification(
      currentUser.id,
      'Seat Confirmed',
      `You are confirmed for ${ws.title}. Check-in code: ${code}`,
      ws.id
    );
    appendAudit(currentUser.email, currentUser.role, 'registration_created', ws.id, `Confirmed seat (${code})`);
    showToast(`Seat confirmed! Check-in code ${code}`);
    return { ok: true, message: 'Seat confirmed', code };
  };

  const joinWaitlist = (workshopId: string): ActionResult => {
    if (!currentUser) {
      navigate({ screen: 'auth', redirectAfterAuth: { screen: 'workshop-detail', workshopId } });
      return { ok: false, message: 'Please sign in to join the waitlist.' };
    }
    const ws = workshops.find((w) => w.id === workshopId);
    if (!ws) return { ok: false, message: 'Workshop not found.' };
    if (!ws.waitlistEnabled) return { ok: false, message: 'Waitlist is disabled for this workshop.' };

    const existing = registrations.find(
      (r) => r.workshopId === workshopId && r.userId === currentUser.id && !r.isPast && r.status === 'Waitlisted'
    );
    if (existing) {
      return { ok: true, message: `Already waitlisted at #${existing.waitlistPosition}.` };
    }
    const metrics = getWorkshopMetrics(ws, registrations);
    const pos = metrics.waitlistCount + 1;
    const newReg: Registration = {
      id: `reg_${Date.now()}`,
      workshopId,
      userId: currentUser.id,
      userName: currentUser.name,
      userEmail: currentUser.email,
      affiliation: currentUser.courseYear || 'Student',
      status: 'Waitlisted',
      checkInCode: generateCheckInCode(),
      registeredAt: 'Just now',
      waitlistPosition: pos,
      source: 'self',
    };
    setRegistrations((prev) => [...prev, newReg]);
    appendAudit(currentUser.email, currentUser.role, 'waitlist_joined', ws.id, `Joined waitlist at position #${pos}`);
    showToast(`Joined waitlist (#${pos})`);
    return { ok: true, message: `Waitlisted at position #${pos}` };
  };

  const cancelRegistration = (registrationId: string): ActionResult => {
    const reg = registrations.find((r) => r.id === registrationId);
    if (!reg) return { ok: false, message: 'Registration not found.' };
    const wasHoldingSeat = reg.status === 'Confirmed' || reg.status === 'Offered';
    setRegistrations((prev) => {
      const updated = prev.map((r) =>
        r.id === registrationId ? { ...r, status: 'Cancelled' as const } : r
      );
      return wasHoldingSeat ? promoteNextWaitlisted(reg.workshopId, updated) : updated;
    });
    appendAudit(currentUser?.email || reg.userEmail, currentUser?.role || 'student', 'registration_cancelled', reg.workshopId, `Cancelled registration ${reg.checkInCode}`);
    showToast('Registration cancelled and seat released');
    return { ok: true, message: 'Cancelled' };
  };

  const confirmWaitlistOffer = (registrationId: string): ActionResult => {
    const reg = registrations.find((r) => r.id === registrationId);
    if (!reg) return { ok: false, message: 'Offer not found.' };
    setRegistrations((prev) =>
      prev.map((r) =>
        r.id === registrationId ? { ...r, status: 'Confirmed', offerExpiresLabel: undefined } : r
      )
    );
    appendAudit(currentUser?.email || reg.userEmail, 'student', 'waitlist_offer_accepted', reg.workshopId, `Confirmed seat (${reg.checkInCode})`);
    showToast(`Seat confirmed! Check-in code ${reg.checkInCode}`);
    return { ok: true, message: 'Confirmed' };
  };

  const declineWaitlistOffer = (registrationId: string): ActionResult => {
    const reg = registrations.find((r) => r.id === registrationId);
    if (!reg) return { ok: false, message: 'Offer not found.' };
    setRegistrations((prev) => {
      const updated = prev.map((r) =>
        r.id === registrationId ? { ...r, status: 'Cancelled' as const } : r
      );
      return promoteNextWaitlisted(reg.workshopId, updated);
    });
    appendAudit(currentUser?.email || reg.userEmail, 'student', 'waitlist_offer_declined', reg.workshopId, 'Offer declined and cascaded');
    showToast('Waitlist offer declined; next participant notified');
    return { ok: true, message: 'Declined' };
  };

  const saveOrPublishWorkshop: EventEaseContextValue['saveOrPublishWorkshop'] = (payload, mode) => {
    if (payload.title.trim().length < 5 || payload.title.trim().length > 120) {
      return { ok: false, message: 'Workshop title must be between 5 and 120 characters.' };
    }
    if (new Date(payload.endIso).getTime() <= new Date(payload.startIso).getTime()) {
      return { ok: false, message: 'End date & time must be later than start date & time.' };
    }
    if (!payload.venue.trim()) {
      return { ok: false, message: 'Venue / Room is required.' };
    }

    const org = organizations.find((o) => o.id === 'org_robotics') || organizations[0];
    if (org.plan === 'free' && payload.capacity > planConfig.freeMaxSeatsPerWorkshop) {
      return {
        ok: false,
        message: `Free plan allows up to ${planConfig.freeMaxSeatsPerWorkshop} seats per workshop. Upgrade to raise capacity.`,
      };
    }

    const publishedByOrg = workshops.filter(
      (w) => w.orgId === org.id && (w.status === 'Published' || w.status === 'Pending Approval')
    ).length;

    if (mode === 'publish' && !payload.id && org.plan === 'free' && publishedByOrg >= planConfig.freeMonthlyPublishLimit) {
      return {
        ok: false,
        message: `Free plan limit reached (${publishedByOrg}/${planConfig.freeMonthlyPublishLimit} workshops this month). Save as Draft or upgrade to Premium.`,
      };
    }

    const inst = institutions.find((i) => i.id === org.institutionId);
    const requiresApproval = Boolean(inst?.facultyApprovalRequired);
    const nextStatus =
      mode === 'draft'
        ? 'Draft'
        : requiresApproval
          ? 'Pending Approval'
          : 'Published';

    const startDate = new Date(payload.startIso);
    const endDate = new Date(payload.endIso);
    const dateLabel = startDate.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const dayGroup = startDate.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    });
    const formatTime = (d: Date) =>
      d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    const timeLabel = `${formatTime(startDate)} – ${formatTime(endDate)} IST`;

    if (payload.id) {
      const existing = workshops.find((w) => w.id === payload.id);
      if (existing) {
        const currentMetrics = getWorkshopMetrics(existing, registrations);
        if (payload.capacity < currentMetrics.seatsUsed) {
          return {
            ok: false,
            message: `Capacity cannot be lowered below ${currentMetrics.seatsUsed} seats currently used.`,
          };
        }
      }
      setWorkshops((prev) =>
        prev.map((w) =>
          w.id === payload.id
            ? {
                ...w,
                ...payload,
                dateLabel,
                timeLabel,
                dayGroup,
                status: nextStatus,
                version: w.version + 1,
                submittedAgo: nextStatus === 'Pending Approval' ? 'Just now' : w.submittedAgo,
              }
            : w
        )
      );
      appendAudit(
        currentUser?.email || 'organizer_meera',
        currentUser?.role || 'organizer',
        mode === 'publish' ? 'workshop_published' : 'workshop_updated',
        payload.id,
        `${mode === 'publish' ? 'Published' : 'Updated draft'} "${payload.title}"`
      );
      showToast(
        nextStatus === 'Pending Approval'
          ? 'Submitted to Faculty Approval Queue'
          : mode === 'publish'
            ? 'Workshop published to discovery'
            : 'Draft saved'
      );
      return { ok: true, message: nextStatus, workshopId: payload.id };
    }

    const newId = `ws_${Date.now()}`;
    const created: Workshop = {
      id: newId,
      orgId: org.id,
      orgName: org.name,
      orgInitials: 'RI',
      hostName: currentUser?.name || 'Meera Nair',
      institutionId: org.institutionId || 'inst_bit',
      institutionName: inst?.name || 'Bengaluru Institute of Technology',
      title: payload.title.trim(),
      description: payload.description.trim(),
      category: payload.category,
      eligibility: payload.eligibility,
      mode: 'In-person',
      startIso: payload.startIso,
      endIso: payload.endIso,
      regCloseIso: payload.regCloseIso || payload.startIso,
      dateLabel,
      timeLabel,
      dayGroup,
      weekBucket: 'next_week',
      venue: payload.venue.trim(),
      venueDetail: payload.venueDetail || 'Main Campus',
      capacity: payload.capacity,
      baseOccupiedCount: 0,
      baseWaitlistCount: 0,
      baseCheckedInCount: 0,
      waitlistEnabled: payload.waitlistEnabled,
      waitlistOfferHours: payload.waitlistOfferHours,
      waitlistLimit: planConfig.defaultWaitlistLimit,
      status: nextStatus,
      submittedAgo: nextStatus === 'Pending Approval' ? 'Just now' : undefined,
      version: 1,
      whatWeProvide: payload.whatWeProvide || 'Workshop materials and starter templates.',
      whatToBring: payload.whatToBring || 'Laptop and college ID.',
      agenda: payload.agenda,
      customQuestions: payload.customQuestions,
    };
    setWorkshops((prev) => [...prev, created]);
    appendAudit(
      currentUser?.email || 'organizer_meera',
      currentUser?.role || 'organizer',
      mode === 'publish' ? 'workshop_published' : 'workshop_create_started',
      newId,
      `${nextStatus}: ${created.title}`
    );
    showToast(
      nextStatus === 'Pending Approval'
        ? 'Submitted for Faculty Approval'
        : mode === 'publish'
          ? 'Workshop published to discovery'
          : 'Draft saved'
    );
    return { ok: true, message: nextStatus, workshopId: newId };
  };

  const duplicateWorkshop = (workshopId: string): ActionResult => {
    const src = workshops.find((w) => w.id === workshopId);
    if (!src) return { ok: false, message: 'Workshop not found.' };
    const copyId = `ws_${Date.now()}`;
    const copy: Workshop = {
      ...src,
      id: copyId,
      title: `${src.title} Copy`.slice(0, 120),
      status: 'Draft',
      baseOccupiedCount: 0,
      baseWaitlistCount: 0,
      baseCheckedInCount: 0,
      version: 1,
    };
    setWorkshops((prev) => [...prev, copy]);
    appendAudit(currentUser?.email || 'organizer', 'organizer', 'workshop_duplicated', copyId, `Duplicated from ${src.id}`);
    showToast('Workshop duplicated as Draft');
    return { ok: true, message: 'Duplicated' };
  };

  const toggleWorkshopRegistrationOpen = (workshopId: string): ActionResult => {
    const ws = workshops.find((w) => w.id === workshopId);
    if (!ws) return { ok: false, message: 'Workshop not found.' };
    const nextStatus = ws.status === 'Registration Closed' ? 'Published' : 'Registration Closed';
    setWorkshops((prev) =>
      prev.map((w) => (w.id === workshopId ? { ...w, status: nextStatus } : w))
    );
    appendAudit(currentUser?.email || 'organizer', 'organizer', 'workshop_registration_toggled', workshopId, `Status changed to ${nextStatus}`);
    showToast(nextStatus === 'Registration Closed' ? 'Registration closed' : 'Registration reopened');
    return { ok: true, message: nextStatus };
  };

  const cancelWorkshop = (workshopId: string, reason: string): ActionResult => {
    if (!reason.trim()) return { ok: false, message: 'Cancellation reason is required.' };
    setWorkshops((prev) =>
      prev.map((w) =>
        w.id === workshopId ? { ...w, status: 'Cancelled', cancelReason: reason.trim() } : w
      )
    );
    setRegistrations((prev) =>
      prev.map((r) =>
        r.workshopId === workshopId && !r.isPast ? { ...r, status: 'Cancelled' } : r
      )
    );
    appendAudit(currentUser?.email || 'organizer', 'organizer', 'workshop_cancelled', workshopId, 'Cancelled workshop and notified registrants', reason);
    showToast('Workshop cancelled and all registrants notified');
    return { ok: true, message: 'Cancelled' };
  };

  const adjustWorkshopCapacity = (workshopId: string, newCapacity: number): ActionResult => {
    const ws = workshops.find((w) => w.id === workshopId);
    if (!ws) return { ok: false, message: 'Workshop not found.' };
    const metrics = getWorkshopMetrics(ws, registrations);
    if (newCapacity < metrics.seatsUsed) {
      return {
        ok: false,
        message: `Cannot lower capacity below ${metrics.seatsUsed} seats currently used.`,
      };
    }
    const diff = newCapacity - ws.capacity;
    setWorkshops((prev) =>
      prev.map((w) => (w.id === workshopId ? { ...w, capacity: newCapacity } : w))
    );
    if (diff > 0) {
      setRegistrations((prev) => {
        let updated = [...prev];
        for (let i = 0; i < diff; i++) {
          updated = promoteNextWaitlisted(workshopId, updated);
        }
        return updated;
      });
    }
    appendAudit(currentUser?.email || 'organizer', 'organizer', 'capacity_updated', workshopId, `Capacity changed ${ws.capacity} -> ${newCapacity}`);
    showToast(`Capacity updated to ${newCapacity} seats`);
    return { ok: true, message: 'Capacity updated' };
  };

  const removeRegistrant = (registrationId: string, reason: string): ActionResult => {
    const reg = registrations.find((r) => r.id === registrationId);
    if (!reg) return { ok: false, message: 'Registration not found.' };
    const wasSeat = reg.status === 'Confirmed' || reg.status === 'Offered';
    setRegistrations((prev) => {
      const updated = prev.map((r) =>
        r.id === registrationId
          ? { ...r, status: 'Removed' as const, removalReason: reason || 'Removed by organizer' }
          : r
      );
      return wasSeat ? promoteNextWaitlisted(reg.workshopId, updated) : updated;
    });
    appendAudit(currentUser?.email || 'organizer', 'organizer', 'registration_removed', reg.id, `Removed ${reg.userName}`, reason);
    showToast('Participant removed & seat released');
    return { ok: true, message: 'Removed' };
  };

  const offerSeatToWaitlisted = (registrationId: string): ActionResult => {
    const reg = registrations.find((r) => r.id === registrationId);
    if (!reg) return { ok: false, message: 'Registration not found.' };
    setRegistrations((prev) =>
      prev.map((r) =>
        r.id === registrationId
          ? { ...r, status: 'Offered', offerExpiresLabel: '24h left to confirm' }
          : r
      )
    );
    pushNotification(reg.userId, 'Waitlist seat offered', 'An organizer offered you a seat. Confirm within 24 hours.', reg.workshopId);
    appendAudit(currentUser?.email || 'organizer', 'organizer', 'waitlist_offer_sent', reg.workshopId, `Manual waitlist offer sent to ${reg.userName}`);
    showToast('Waitlist offer sent');
    return { ok: true, message: 'Offered' };
  };

  const addRegistrantOnBehalf = (workshopId: string, name: string, email: string): ActionResult => {
    if (!name.trim() || !email.includes('@')) {
      return { ok: false, message: 'Valid name and email are required.' };
    }
    const ws = workshops.find((w) => w.id === workshopId);
    if (!ws) return { ok: false, message: 'Workshop not found.' };
    const metrics = getWorkshopMetrics(ws, registrations);
    if (metrics.isFull) {
      return { ok: false, message: 'Workshop is at capacity. Increase capacity first.' };
    }
    const code = generateCheckInCode();
    const newReg: Registration = {
      id: `reg_${Date.now()}`,
      workshopId,
      userId: `user_ext_${Date.now()}`,
      userName: name.trim(),
      userEmail: email.trim().toLowerCase(),
      affiliation: 'Added by Organizer',
      status: 'Confirmed',
      checkInCode: code,
      registeredAt: 'Just now',
      source: 'added by organizer',
    };
    setRegistrations((prev) => [newReg, ...prev]);
    appendAudit(currentUser?.email || 'organizer', 'organizer', 'registration_added_on_behalf', workshopId, `Added ${name.trim()} (${code})`);
    showToast(`Added ${name.trim()} (${code})`);
    return { ok: true, message: 'Added', code };
  };

  const sendBroadcast = (workshopId: string, audience: string, message: string): ActionResult => {
    if (!message.trim() || message.length > 2000) {
      return { ok: false, message: 'Message must be between 1 and 2,000 characters.' };
    }
    const todayCount = broadcasts.filter((b) => b.workshopId === workshopId).length;
    if (todayCount >= 5) {
      return { ok: false, message: 'Daily limit of 5 broadcasts per workshop reached.' };
    }
    setBroadcasts((prev) => [
      {
        id: `bc_${Date.now()}`,
        workshopId,
        audience,
        message: message.trim(),
        sentAt: 'Just now',
        sender: currentUser?.name || 'Meera Nair',
      },
      ...prev,
    ]);
    appendAudit(currentUser?.email || 'organizer', 'organizer', 'broadcast_sent', workshopId, `Sent update to ${audience}`);
    showToast(`Update sent to ${audience} registrants`);
    return { ok: true, message: 'Broadcast sent' };
  };

  const exportWorkshopCsv = (workshopId: string) => {
    const ws = workshops.find((w) => w.id === workshopId);
    if (!ws) return;
    downloadRegistrationsCsv(ws, registrations);
    const count = registrations.filter((r) => r.workshopId === workshopId && !r.isPast).length;
    appendAudit(
      currentUser?.email || 'organizer_meera',
      currentUser?.role || 'organizer',
      'registrations_exported',
      workshopId,
      `registrations_exported (${workshopId}, ${count} rows)`
    );
    showToast('CSV exported (audit-logged)');
  };

  const exportAttendanceCsv = (workshopId: string, onlyPresent = false) => {
    const ws = workshops.find((w) => w.id === workshopId);
    if (!ws) return;
    const { totalCount, presentCount } = downloadAttendanceCsv(ws, registrations, onlyPresent);
    appendAudit(
      currentUser?.email || 'organizer_meera',
      currentUser?.role || 'organizer',
      'attendance_exported',
      workshopId,
      `attendance_exported (${workshopId}, ${presentCount} present / ${totalCount} confirmed${onlyPresent ? ', present-only' : ''})`
    );
    showToast(
      onlyPresent
        ? `Attendance exported (${presentCount} checked-in attendees)`
        : `Attendance sheet exported (${presentCount} present of ${totalCount})`
    );
  };

  const inviteTeamMember = (
    email: string,
    name: string,
    role: 'committee' | 'volunteer'
  ): ActionResult => {
    if (!email.includes('@') || !name.trim()) {
      return { ok: false, message: 'Valid name and email are required.' };
    }
    const org = organizations[0];
    const activeDelegates = teamMembers.filter(
      (m) => m.orgId === org.id && m.role !== 'organizer' && m.status !== 'Revoked'
    ).length;
    if (org.plan === 'free' && activeDelegates >= planConfig.freeMaxTeamMembers) {
      return {
        ok: false,
        message: `Free plan allows up to ${planConfig.freeMaxTeamMembers} team members. Upgrade to invite more.`,
      };
    }
    const newMember: TeamMember = {
      id: `tm_${Date.now()}`,
      orgId: org.id,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role,
      status: 'Invited',
      assignedWorkshopIds: workshops.filter((w) => w.orgId === org.id).map((w) => w.id),
      canRemoveRegistrants: role === 'committee',
    };
    setTeamMembers((prev) => [...prev, newMember]);
    appendAudit(currentUser?.email || 'organizer', 'organizer', 'team_member_invited', org.id, `Invited ${email} as ${role}`);
    showToast(`Invitation sent to ${email} (${role})`);
    return { ok: true, message: 'Invited' };
  };

  const revokeTeamMember = (memberId: string) => {
    const m = teamMembers.find((t) => t.id === memberId);
    setTeamMembers((prev) =>
      prev.map((t) => (t.id === memberId ? { ...t, status: 'Revoked' } : t))
    );
    if (m) {
      appendAudit(currentUser?.email || 'organizer', 'organizer', 'team_member_revoked', memberId, `Revoked access for ${m.email}`);
    }
    showToast('Team member access revoked');
  };

  const checkInByCode: EventEaseContextValue['checkInByCode'] = (
    workshopId,
    rawCode,
    method = 'code'
  ) => {
    const parsed = normalizeCheckInPayload(rawCode);
    const val = parsed.code;
    if (!val) {
      return {
        status: 'invalid',
        title: 'Enter or scan a check-in code',
        desc: 'Type or scan a QR pass or code such as EE-8492A or EE-3104C.',
      };
    }
    if (offlineMode) {
      setOfflineCheckInQueue((prev) => [
        ...prev,
        { code: val, workshopId, timestamp: new Date().toLocaleTimeString() },
      ]);
      return {
        status: 'queued',
        title: `Queued offline: ${val}`,
        desc: 'Connection offline — check-in stored locally and will sync on reconnect.',
      };
    }

    const matchThisWs = registrations.find(
      (r) => r.workshopId === workshopId && r.checkInCode.toUpperCase() === val && !r.isPast
    );
    if (!matchThisWs) {
      const otherWsReg = registrations.find(
        (r) => r.checkInCode.toUpperCase() === val && !r.isPast
      );
      if (otherWsReg) {
        const otherWs = workshops.find((w) => w.id === otherWsReg.workshopId);
        return {
          status: 'wrong_workshop',
          title: 'Registered for a different workshop',
          desc: `Code ${val} (${otherWsReg.userName}) belongs to "${otherWs?.title || otherWsReg.workshopId}".`,
        };
      }
      return {
        status: 'invalid',
        title: 'Not registered for this workshop',
        desc: `Code "${val}" is invalid or does not match an active registration.`,
      };
    }

    if (matchThisWs.status === 'Attended') {
      return {
        status: 'already',
        title: `Already checked in: ${matchThisWs.userName}`,
        desc: `Checked in at ${matchThisWs.checkedInAt || 'earlier today'} by ${matchThisWs.checkedInBy || 'Volunteer desk'}.`,
      };
    }
    if (matchThisWs.status !== 'Confirmed') {
      return {
        status: 'invalid',
        title: `Status is ${matchThisWs.status}`,
        desc: `${matchThisWs.userName} is ${matchThisWs.status} and cannot check in without organizer override.`,
      };
    }

    const nowTime = new Date().toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
    const checker = currentUser?.name || 'Venue Desk';
    setRegistrations((prev) =>
      prev.map((r) =>
        r.id === matchThisWs.id
          ? { ...r, status: 'Attended', checkedInAt: nowTime, checkedInBy: checker }
          : r
      )
    );
    appendAudit(
      currentUser?.email || 'volunteer',
      currentUser?.role || 'volunteer',
      method === 'qr' ? 'checkin_completed_qr' : 'checkin_completed',
      workshopId,
      `Checked in ${matchThisWs.userName} (${val}) via ${method === 'qr' ? 'QR scan' : 'code'}`
    );
    return {
      status: 'success',
      title: `Checked in: ${matchThisWs.userName} (${val})`,
      desc:
        method === 'qr'
          ? 'QR code verified & attendance recorded just now.'
          : 'Attendance recorded just now.',
    };
  };

  const checkInRegistrationRow = (registrationId: string, manualOverride = false): ActionResult => {
    const reg = registrations.find((r) => r.id === registrationId);
    if (!reg) return { ok: false, message: 'Registration not found.' };
    if (reg.status === 'Attended') {
      return { ok: false, message: `Already checked in at ${reg.checkedInAt || 'earlier'}.` };
    }
    if (reg.status !== 'Confirmed' && !manualOverride) {
      return { ok: false, message: `Participant is ${reg.status}.` };
    }
    const nowTime = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    setRegistrations((prev) =>
      prev.map((r) =>
        r.id === registrationId
          ? { ...r, status: 'Attended', checkedInAt: nowTime, checkedInBy: currentUser?.name || 'Organizer' }
          : r
      )
    );
    appendAudit(
      currentUser?.email || 'organizer',
      currentUser?.role || 'organizer',
      manualOverride ? 'manual_attendance_override' : 'checkin_completed',
      reg.workshopId,
      `Marked ${reg.userName} Attended`
    );
    showToast(`Checked in: ${reg.userName}`);
    return { ok: true, message: 'Checked in' };
  };

  const unmarkCheckIn = (registrationId: string): ActionResult => {
    const reg = registrations.find((r) => r.id === registrationId);
    if (!reg) return { ok: false, message: 'Registration not found.' };
    setRegistrations((prev) =>
      prev.map((r) =>
        r.id === registrationId
          ? { ...r, status: 'Confirmed', checkedInAt: undefined, checkedInBy: undefined }
          : r
      )
    );
    appendAudit(currentUser?.email || 'organizer', 'organizer', 'attendance_unmarked', reg.workshopId, `Reverted ${reg.userName} to Confirmed`);
    showToast('Attendance unmarked (reverted to Confirmed)');
    return { ok: true, message: 'Reverted' };
  };

  const syncOfflineQueue = () => {
    if (offlineCheckInQueue.length === 0) {
      setOfflineMode(false);
      return;
    }
    setOfflineMode(false);
    let synced = 0;
    const nowTime = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    setRegistrations((prev) =>
      prev.map((r) => {
        const queued = offlineCheckInQueue.find(
          (q) => q.workshopId === r.workshopId && q.code === r.checkInCode.toUpperCase()
        );
        if (queued && r.status === 'Confirmed') {
          synced++;
          return { ...r, status: 'Attended', checkedInAt: nowTime, checkedInBy: 'Offline Sync' };
        }
        return r;
      })
    );
    setOfflineCheckInQueue([]);
    showToast(`Connection restored: ${synced} queued check-in(s) synced`);
  };

  const decideApproval = (
    workshopId: string,
    decision: 'approve' | 'reject',
    note: string
  ): ActionResult => {
    if (decision === 'reject' && !note.trim()) {
      return { ok: false, message: 'A rejection reason is required so the organizer knows what to fix.' };
    }
    setWorkshops((prev) =>
      prev.map((w) =>
        w.id === workshopId
          ? {
              ...w,
              status: decision === 'approve' ? 'Published' : 'Draft',
              approvalNote: note.trim() || undefined,
            }
          : w
      )
    );
    appendAudit(
      currentUser?.email || 'faculty_rao',
      'faculty',
      'approval_decided',
      workshopId,
      `approval_decided (${workshopId}, ${decision === 'approve' ? 'approved' : 'rejected'})`,
      note.trim() || undefined
    );
    showToast(
      decision === 'approve'
        ? 'Workshop approved & published to discovery'
        : 'Workshop returned to Draft with reason'
    );
    return { ok: true, message: decision };
  };

  const onboardInstitution = (
    name: string,
    city: string,
    facultyApprovalRequired: boolean,
    approverName: string
  ): ActionResult => {
    if (!name.trim() || !city.trim()) {
      return { ok: false, message: 'Institution name and city are required.' };
    }
    const newInst: Institution = {
      id: `inst_${Date.now()}`,
      name: name.trim(),
      city: city.trim(),
      facultyApprovalRequired,
      facultyApproverName: facultyApprovalRequired ? approverName.trim() || 'Assigned Faculty' : '—',
      status: 'Active',
      activeOrganizers: 1,
    };
    setInstitutions((prev) => [...prev, newInst]);
    appendAudit(currentUser?.email || 'admin', 'admin', 'institution_onboarded', newInst.id, `Onboarded ${newInst.name}`);
    showToast(`Onboarded ${newInst.name}`);
    return { ok: true, message: 'Onboarded' };
  };

  const toggleInstitutionStatus = (institutionId: string) => {
    const inst = institutions.find((i) => i.id === institutionId);
    if (!inst) return;
    const nextStatus = inst.status === 'Active' ? 'Suspended' : 'Active';
    setInstitutions((prev) =>
      prev.map((i) => (i.id === institutionId ? { ...i, status: nextStatus } : i))
    );
    appendAudit(
      currentUser?.email || 'admin',
      'admin',
      nextStatus === 'Suspended' ? 'institution_suspended' : 'institution_reactivated',
      institutionId,
      `${inst.name} -> ${nextStatus}`,
      'Admin console moderation toggle'
    );
    showToast(`${inst.name} ${nextStatus}`);
  };

  const toggleInstitutionApprovalSetting = (institutionId: string) => {
    const inst = institutions.find((i) => i.id === institutionId);
    if (!inst) return;
    setInstitutions((prev) =>
      prev.map((i) =>
        i.id === institutionId
          ? {
              ...i,
              facultyApprovalRequired: !i.facultyApprovalRequired,
              facultyApproverName: !i.facultyApprovalRequired
                ? i.facultyApproverName === '—'
                  ? 'Dr. Rao'
                  : i.facultyApproverName
                : '—',
            }
          : i
      )
    );
    appendAudit(
      currentUser?.email || 'admin',
      'admin',
      'institution_approval_toggled',
      institutionId,
      `Faculty approval ${!inst.facultyApprovalRequired ? 'enabled' : 'disabled'}`
    );
    showToast('Institution approval setting updated');
  };

  const adminUnpublishWorkshop = (workshopId: string, reason: string) => {
    setWorkshops((prev) =>
      prev.map((w) =>
        w.id === workshopId
          ? { ...w, status: 'Cancelled', cancelReason: `Removed by moderation: ${reason}` }
          : w
      )
    );
    appendAudit(currentUser?.email || 'admin', 'admin', 'workshop_unpublished_admin', workshopId, `Unpublished workshop`, reason);
    showToast('Workshop removed from discovery');
  };

  const flagWorkshop = (workshopId: string, reason: string) => {
    setWorkshops((prev) =>
      prev.map((w) => (w.id === workshopId ? { ...w, flaggedReason: reason } : w))
    );
    appendAudit(currentUser?.email || 'user', currentUser?.role || 'student', 'workshop_flagged', workshopId, `Flagged for review: ${reason}`);
    showToast('Report submitted to moderation queue');
  };

  const updatePlanConfig = (next: PlanConfig) => {
    setPlanConfig(next);
    appendAudit(currentUser?.email || 'admin', 'admin', 'plan_config_updated', 'platform_config', `Updated free limits: ${next.freeMonthlyPublishLimit} workshops, ${next.freeMaxSeatsPerWorkshop} seats`, 'Platform configuration update');
    showToast('Plan limits updated');
  };

  const submitSupportTicket = (workshopId: string | undefined, description: string): SupportTicket => {
    const ws = workshops.find((w) => w.id === workshopId);
    const ref = `EE-SUP-${Math.floor(1000 + Math.random() * 9000)}`;
    const ticket: SupportTicket = {
      id: `sup_${Date.now()}`,
      ref,
      userId: currentUser?.id || 'guest',
      workshopId,
      workshopTitle: ws?.title,
      description,
      createdAt: 'Just now',
      status: 'Open',
    };
    setTickets((prev) => [ticket, ...prev]);
    showToast(`Support ticket #${ref} submitted`);
    return ticket;
  };

  const markNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setUsers(DEMO_USERS);
    setCurrentUserId('user_aarav');
    setInstitutions(INITIAL_INSTITUTIONS);
    setOrganizations(INITIAL_ORGANIZATIONS);
    setTeamMembers(INITIAL_TEAM_MEMBERS);
    setWorkshops(INITIAL_WORKSHOPS);
    setRegistrations(INITIAL_REGISTRATIONS);
    setAuditLogs(INITIAL_AUDIT_LOGS);
    setNotifications(INITIAL_NOTIFICATIONS);
    setTickets(INITIAL_TICKETS);
    setPlanConfig(INITIAL_PLAN_CONFIG);
    setOfflineMode(false);
    setOfflineCheckInQueue([]);
    showToast('Demo state reset to initial pilot snapshot');
  };

  return (
    <EventEaseContext.Provider
      value={{
        route,
        navigate,
        currentUser,
        users,
        institutions,
        organizations,
        teamMembers,
        workshops,
        registrations,
        auditLogs,
        notifications,
        tickets,
        planConfig,
        broadcasts,
        offlineMode,
        offlineCheckInQueue,
        toastMessage,
        showToast,
        signInWithEmail,
        signInAsDemoPersona,
        signUpAccount,
        verifyCurrentUserEmail,
        signOut,
        updateUserProfile,
        requestAccountDeletion,
        updateOrganizationProfile,
        upgradeOrganizationPlan,
        registerForWorkshop,
        joinWaitlist,
        cancelRegistration,
        confirmWaitlistOffer,
        declineWaitlistOffer,
        saveOrPublishWorkshop,
        duplicateWorkshop,
        toggleWorkshopRegistrationOpen,
        cancelWorkshop,
        adjustWorkshopCapacity,
        removeRegistrant,
        offerSeatToWaitlisted,
        addRegistrantOnBehalf,
        sendBroadcast,
        exportWorkshopCsv,
        exportAttendanceCsv,
        inviteTeamMember,
        revokeTeamMember,
        checkInByCode,
        checkInRegistrationRow,
        unmarkCheckIn,
        setOfflineMode,
        syncOfflineQueue,
        decideApproval,
        onboardInstitution,
        toggleInstitutionStatus,
        toggleInstitutionApprovalSetting,
        adminUnpublishWorkshop,
        flagWorkshop,
        updatePlanConfig,
        submitSupportTicket,
        markNotificationsRead,
        resetDemoData,
      }}
    >
      {children}
    </EventEaseContext.Provider>
  );
};

export function useEventEase() {
  const ctx = useContext(EventEaseContext);
  if (!ctx) throw new Error('useEventEase must be used within EventEaseProvider');
  return ctx;
}
