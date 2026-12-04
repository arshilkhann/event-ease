import React, { useMemo, useState } from 'react';
import { AppFooter, CheckInPassModal, MaterialIcon } from '../components/SharedUI';
import { useEventEase } from '../store/EventEaseContext';
import { getWorkshopMetrics } from '../utils/eventEaseHelpers';

export const OrganizerDashboardScreen: React.FC = () => {
  const {
    workshops,
    registrations,
    organizations,
    teamMembers,
    planConfig,
    navigate,
    adjustWorkshopCapacity,
    exportWorkshopCsv,
    exportAttendanceCsv,
    checkInRegistrationRow,
    offerSeatToWaitlisted,
    removeRegistrant,
    addRegistrantOnBehalf,
    sendBroadcast,
    toggleWorkshopRegistrationOpen,
    duplicateWorkshop,
    cancelWorkshop,
    inviteTeamMember,
    revokeTeamMember,
    updateOrganizationProfile,
    upgradeOrganizationPlan,
  } = useEventEase();

  const org = organizations[0];
  const orgWorkshops = workshops.filter((w) => w.orgId === org.id || w.orgId === 'org_maker');
  const [selectedWsId, setSelectedWsId] = useState<string>('ws_esp32');
  const [studioView, setStudioView] = useState<'registrations' | 'workshops' | 'team'>('registrations');
  const [regSearch, setRegSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'confirmed' | 'waitlisted' | 'attended'>('all');

  // Modals
  const [capModalOpen, setCapModalOpen] = useState(false);
  const [newCapValue, setNewCapValue] = useState(40);
  const [capError, setCapError] = useState<string | null>(null);

  const [removeTarget, setRemoveTarget] = useState<{ id: string; name: string } | null>(null);
  const [removeReason, setRemoveReason] = useState('');

  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [broadcastAudience, setBroadcastAudience] = useState('All Confirmed');
  const [broadcastText, setBroadcastText] = useState('');

  const [addRegOpen, setAddRegOpen] = useState(false);
  const [addRegName, setAddRegName] = useState('');
  const [addRegEmail, setAddRegEmail] = useState('');

  const [cancelWsOpen, setCancelWsOpen] = useState(false);
  const [cancelWsReason, setCancelWsReason] = useState('');
  const [passModal, setPassModal] = useState<{
    title: string;
    code: string;
    holderName: string;
  } | null>(null);

  // Team & Org form state
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'committee' | 'volunteer'>('committee');
  const [teamError, setTeamError] = useState<string | null>(null);
  const [orgDesc, setOrgDesc] = useState(org.description);
  const [orgEmail, setOrgEmail] = useState(org.contactEmail);

  const selectedWs = workshops.find((w) => w.id === selectedWsId) || workshops[0];
  const metrics = getWorkshopMetrics(selectedWs, registrations);

  const publishedDecCount = workshops.filter(
    (w) => w.orgId === org.id && (w.status === 'Published' || w.status === 'Pending Approval')
  ).length;
  const totalConfirmedAcrossOrg = orgWorkshops.reduce(
    (acc, w) => acc + getWorkshopMetrics(w, registrations).seatsUsed,
    0
  );
  const avgFillRate = orgWorkshops.length
    ? Math.round(
        orgWorkshops.reduce((acc, w) => acc + getWorkshopMetrics(w, registrations).fillPercent, 0) /
          orgWorkshops.length
      )
    : 0;

  const wsRegistrations = useMemo(() => {
    const q = regSearch.trim().toLowerCase();
    return registrations
      .filter((r) => r.workshopId === selectedWs.id && !r.isPast)
      .filter((r) => {
        if (statusFilter === 'confirmed' && r.status !== 'Confirmed' && r.status !== 'Offered') return false;
        if (statusFilter === 'waitlisted' && r.status !== 'Waitlisted') return false;
        if (statusFilter === 'attended' && r.status !== 'Attended') return false;
        if (q) {
          const hay = `${r.userName} ${r.userEmail} ${r.checkInCode} ${r.affiliation}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [registrations, selectedWs.id, regSearch, statusFilter]);

  const allWsRegsCount = registrations.filter((r) => r.workshopId === selectedWs.id && !r.isPast).length;
  const confirmedTabCount = metrics.seatsUsed;
  const waitlistedTabCount = metrics.waitlistCount;
  const attendedTabCount = metrics.checkedInCount;

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      {/* Organizer Studio Header (matches Organizer_Dashboard.html) */}
      <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => navigate({ screen: 'discovery' })}
              className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
            >
              <span className="w-8 h-8 rounded bg-light-primary text-light-on-primary flex items-center justify-center">
                <MaterialIcon name="event_available" className="text-[18px]" />
              </span>
              <span className="font-headline text-[18px] font-semibold text-light-on-surface tracking-tight">
                Event Ease
              </span>
            </button>

            <nav aria-label="Organizer" className="hidden md:flex items-center gap-1">
              <button
                type="button"
                onClick={() => setStudioView('registrations')}
                className={`px-3.5 py-2 rounded font-label text-[14px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  studioView === 'registrations'
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                }`}
              >
                Overview
              </button>
              <button
                type="button"
                onClick={() => setStudioView('workshops')}
                className={`px-3.5 py-2 rounded font-label text-[14px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  studioView === 'workshops'
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                }`}
              >
                Workshops
              </button>
              <button
                type="button"
                onClick={() => navigate({ screen: 'venue-checkin' })}
                className="px-3.5 py-2 rounded font-label text-[14px] font-semibold text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface whitespace-nowrap shrink-0 transition-colors"
              >
                Check-in
              </button>
              <button
                type="button"
                onClick={() => setStudioView('team')}
                className={`px-3.5 py-2 rounded font-label text-[14px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  studioView === 'team'
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                }`}
              >
                Team &amp; Plan
              </button>
              <button
                type="button"
                onClick={() => navigate({ screen: 'faculty-approval' })}
                className="px-3.5 py-2 rounded font-label text-[14px] font-semibold text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface whitespace-nowrap shrink-0 transition-colors"
              >
                Approvals
              </button>
              <button
                type="button"
                onClick={() => navigate({ screen: 'admin-console' })}
                className="px-3.5 py-2 rounded font-label text-[14px] font-semibold text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface whitespace-nowrap shrink-0 transition-colors"
              >
                Admin
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant whitespace-nowrap">
              <span className="font-label text-[12px] font-semibold tabular-nums">
                {org.plan === 'premium'
                  ? `Premium • ${publishedDecCount} published`
                  : `Free Plan • ${publishedDecCount}/${planConfig.freeMonthlyPublishLimit} published`}
              </span>
            </span>
            <button
              type="button"
              onClick={() => navigate({ screen: 'create-workshop' })}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-[14px] font-semibold whitespace-nowrap shrink-0"
            >
              <MaterialIcon name="add" className="text-[18px]" />
              Create Workshop
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 py-6 pb-20 flex flex-col gap-6">
        {/* Page Title & Context */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="font-label text-[12px] font-semibold text-light-primary">
              {org.name}
            </span>
            <h1 className="font-headline text-[32px] md:text-[36px] leading-[42px] font-bold text-light-on-surface">
              Organizer Dashboard
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select active workshop"
              value={selectedWs.id}
              onChange={(e) => setSelectedWsId(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-label text-[13px] font-semibold text-light-on-surface focus:border-light-primary focus:outline-none"
            >
              {workshops.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.title} ({w.status})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => navigate({ screen: 'discovery' })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors font-label text-[12px] font-semibold whitespace-nowrap"
            >
              <MaterialIcon name="open_in_new" className="text-[16px]" />
              Public Listing
            </button>
          </div>
        </div>

        {/* KPI Metric Row */}
        <section aria-label="Key metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col justify-between gap-2">
            <header className="flex items-center justify-between">
              <h2 className="font-title text-[14px] font-semibold text-light-on-surface-variant">
                Published (Dec)
              </h2>
              <MaterialIcon name="event_note" className="text-[18px] text-light-primary" />
            </header>
            <div className="flex items-center gap-2">
              <p className="font-headline text-[26px] leading-[32px] font-semibold text-light-on-surface tabular-nums">
                {publishedDecCount} / {org.plan === 'premium' ? '∞' : planConfig.freeMonthlyPublishLimit}
              </p>
              <span className="font-body text-[12px] text-light-on-surface-variant">
                {org.plan === 'premium' ? 'Unlimited plan' : 'Free tier limit'}
              </span>
            </div>
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col justify-between gap-2">
            <header className="flex items-center justify-between">
              <h2 className="font-title text-[14px] font-semibold text-light-on-surface-variant">
                Confirmed Seats
              </h2>
              <MaterialIcon name="how_to_reg" className="text-[18px] text-light-primary" />
            </header>
            <div className="flex items-center gap-2">
              <p className="font-headline text-[26px] leading-[32px] font-semibold text-light-on-surface tabular-nums">
                {totalConfirmedAcrossOrg}
              </p>
              <span className="font-body text-[12px] text-success">
                Across {orgWorkshops.length} sessions
              </span>
            </div>
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col justify-between gap-2">
            <header className="flex items-center justify-between">
              <h2 className="font-title text-[14px] font-semibold text-light-on-surface-variant">
                Avg. Fill Rate
              </h2>
              <MaterialIcon name="donut_large" className="text-[18px] text-light-primary" />
            </header>
            <div className="flex items-center gap-2">
              <p className="font-headline text-[26px] leading-[32px] font-semibold text-light-on-surface tabular-nums">
                {avgFillRate}%
              </p>
              <span className="font-body text-[12px] text-light-on-surface-variant">
                Target 70%
              </span>
            </div>
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col justify-between gap-2">
            <header className="flex items-center justify-between">
              <h2 className="font-title text-[14px] font-semibold text-light-on-surface-variant">
                Waitlist Queue
              </h2>
              <MaterialIcon name="hourglass_top" className="text-[18px] text-light-secondary" />
            </header>
            <div className="flex items-center gap-2">
              <p className="font-headline text-[26px] leading-[32px] font-semibold text-light-on-surface tabular-nums">
                {metrics.waitlistCount}
              </p>
              <span className="font-body text-[12px] text-light-secondary">
                Auto-offer active
              </span>
            </div>
          </article>
        </section>

        {studioView === 'registrations' && (
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col">
            {/* Workshop Header Bar */}
            <div className="p-5 border-b border-light-outline-variant flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-light-surface-container-low/50">
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-headline text-[22px] leading-[28px] font-semibold text-light-on-surface">
                    {selectedWs.title}
                  </h2>
                  <span
                    className={`font-label text-[12px] font-semibold px-2.5 py-0.5 rounded-full ${
                      selectedWs.status === 'Published'
                        ? 'bg-success-container text-on-success-container'
                        : selectedWs.status === 'Cancelled'
                          ? 'bg-light-error-container text-light-on-error-container'
                          : 'bg-warning-container text-on-warning-container'
                    }`}
                  >
                    {selectedWs.status}
                  </span>
                </div>
                <p className="font-body text-[12px] text-light-on-surface-variant tabular-nums">
                  {selectedWs.dateLabel} • {selectedWs.timeLabel} • {selectedWs.venue} • {metrics.seatsUsed} / {selectedWs.capacity} seats used ({metrics.seatsLeft} left)
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate({ screen: 'venue-checkin' })}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-[12px] font-semibold whitespace-nowrap"
                >
                  <MaterialIcon name="qr_code_scanner" className="text-[16px]" />
                  QR Check-in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewCapValue(selectedWs.capacity + 5);
                    setCapError(null);
                    setCapModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-[12px] font-semibold whitespace-nowrap"
                >
                  <MaterialIcon name="tune" className="text-[16px]" />
                  Adjust Capacity
                </button>
                <button
                  type="button"
                  onClick={() => setAddRegOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-[12px] font-semibold whitespace-nowrap"
                >
                  <MaterialIcon name="person_add" className="text-[16px]" />
                  Add Registrant
                </button>
                <button
                  type="button"
                  onClick={() => setBroadcastOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-[12px] font-semibold whitespace-nowrap"
                >
                  <MaterialIcon name="mail" className="text-[16px]" />
                  Message
                </button>
                <button
                  type="button"
                  onClick={() => exportWorkshopCsv(selectedWs.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-[12px] font-semibold whitespace-nowrap"
                >
                  <MaterialIcon name="download" className="text-[16px]" />
                  Export Registrations
                </button>
                <button
                  type="button"
                  onClick={() => exportAttendanceCsv(selectedWs.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-[12px] font-semibold whitespace-nowrap"
                >
                  <MaterialIcon name="fact_check" className="text-[16px]" />
                  Export Attendance
                </button>
              </div>
            </div>

            {/* Search & Status Filter Toolbar */}
            <div className="p-5 border-b border-light-surface-container flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="w-full md:w-80 relative flex items-center">
                <MaterialIcon
                  name="search"
                  className="text-[18px] absolute left-3 text-light-outline pointer-events-none"
                />
                <input
                  type="search"
                  value={regSearch}
                  onChange={(e) => setRegSearch(e.target.value)}
                  placeholder="Search attendee name or email..."
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-3.5 py-2 text-[14px] text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'all', label: `All (${allWsRegsCount})` },
                    { id: 'confirmed', label: `Confirmed (${confirmedTabCount})` },
                    { id: 'waitlisted', label: `Waitlisted (${waitlistedTabCount})` },
                    { id: 'attended', label: `Attended (${attendedTabCount})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-full font-label text-[12px] font-semibold tabular-nums whitespace-nowrap transition-colors ${
                      statusFilter === tab.id
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-outline'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Registrations Table */}
            <div className="w-full overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant">
                      Participant
                    </th>
                    <th scope="col" className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant">
                      Affiliation
                    </th>
                    <th scope="col" className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant">
                      Check-in Code
                    </th>
                    <th scope="col" className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant">
                      Registered
                    </th>
                    <th scope="col" className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-surface-container">
                  {wsRegistrations.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-[14px] text-light-on-surface-variant">
                        No registrations match your filter.
                      </td>
                    </tr>
                  ) : (
                    wsRegistrations.map((row) => {
                      const badgeStyle =
                        row.status === 'Confirmed' || row.status === 'Attended'
                          ? 'bg-success-container text-on-success-container'
                          : row.status === 'Waitlisted' || row.status === 'Offered'
                            ? 'bg-warning-container text-on-warning-container'
                            : 'bg-light-error-container text-light-on-error-container';

                      return (
                        <tr
                          key={row.id}
                          className="hover:bg-light-surface-container-low/60 transition-colors"
                        >
                          <td className="px-4 py-3.5">
                            <p className="font-title text-[14px] font-semibold text-light-on-surface">
                              {row.userName}
                            </p>
                            <p className="font-body text-[12px] text-light-on-surface-variant">
                              {row.userEmail}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 font-body text-[14px] text-light-on-surface-variant">
                            {row.affiliation}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`font-label text-[12px] font-semibold px-2.5 py-0.5 rounded-full tabular-nums whitespace-nowrap ${badgeStyle}`}
                            >
                              {row.status === 'Waitlisted'
                                ? `Waitlisted #${row.waitlistPosition || 1}`
                                : row.status === 'Offered'
                                  ? 'Offered (24h)'
                                  : row.status}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 font-mono text-[12px] text-light-on-surface tabular-nums">
                            {row.status === 'Waitlisted' ? (
                              '—'
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setPassModal({
                                    title: selectedWs.title,
                                    code: row.checkInCode,
                                    holderName: row.userName,
                                  })
                                }
                                className="inline-flex items-center gap-1.5 text-light-primary hover:underline font-mono text-[12px] tabular-nums"
                                title="View QR Pass"
                              >
                                <MaterialIcon name="qr_code_2" className="text-[15px]" />
                                {row.checkInCode}
                              </button>
                            )}
                          </td>
                          <td className="px-4 py-3.5 font-body text-[12px] text-light-on-surface-variant tabular-nums">
                            {row.registeredAt}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex items-center gap-3">
                              {row.status === 'Confirmed' && (
                                <button
                                  type="button"
                                  onClick={() => checkInRegistrationRow(row.id)}
                                  className="text-light-primary hover:underline font-label text-[12px] font-semibold whitespace-nowrap"
                                >
                                  Check In
                                </button>
                              )}
                              {row.status === 'Attended' && (
                                <span className="text-success font-label text-[12px] font-semibold whitespace-nowrap">
                                  Checked In
                                </span>
                              )}
                              {row.status === 'Waitlisted' && (
                                <button
                                  type="button"
                                  onClick={() => offerSeatToWaitlisted(row.id)}
                                  className="text-light-primary hover:underline font-label text-[12px] font-semibold whitespace-nowrap"
                                >
                                  Offer Seat
                                </button>
                              )}
                              {row.status !== 'Removed' && row.status !== 'Cancelled' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRemoveTarget({ id: row.id, name: row.userName });
                                    setRemoveReason('');
                                  }}
                                  className="text-light-error hover:underline font-label text-[12px] font-semibold whitespace-nowrap"
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {studioView === 'workshops' && (
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="p-5 border-b border-light-outline-variant flex items-center justify-between">
              <h2 className="font-headline text-[20px] font-semibold text-light-on-surface">
                All Club Workshops ({workshops.length})
              </h2>
              <button
                type="button"
                onClick={() => navigate({ screen: 'create-workshop' })}
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-[13px] font-semibold"
              >
                New Workshop
              </button>
            </div>
            <div className="divide-y divide-light-surface-container">
              {workshops.map((ws) => {
                const m = getWorkshopMetrics(ws, registrations);
                return (
                  <div
                    key={ws.id}
                    className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <span className="font-label text-[12px] font-semibold px-2.5 py-0.5 rounded-full bg-light-surface-variant text-light-primary">
                          {ws.status}
                        </span>
                        <span className="font-mono text-[12px] text-light-on-surface-variant tabular-nums">
                          {m.seatsUsed}/{ws.capacity} seats • {m.checkedInCount} checked in
                        </span>
                      </div>
                      <h3 className="font-headline text-[18px] font-semibold text-light-on-surface">
                        {ws.title}
                      </h3>
                      <p className="font-body text-[12px] text-light-on-surface-variant">
                        {ws.dateLabel} • {ws.timeLabel} • {ws.venue}
                      </p>
                      {ws.approvalNote && ws.status === 'Draft' && (
                        <p className="font-body text-[12px] text-light-error">
                          Faculty note: {ws.approvalNote}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedWsId(ws.id);
                          setStudioView('registrations');
                        }}
                        className="px-3 py-1.5 rounded border border-light-outline-variant font-label text-[12px] font-semibold hover:bg-light-surface-container-low"
                      >
                        Manage Roster
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateWorkshop(ws.id)}
                        className="px-3 py-1.5 rounded border border-light-outline-variant font-label text-[12px] font-semibold hover:bg-light-surface-container-low"
                      >
                        Duplicate
                      </button>
                      {(ws.status === 'Published' || ws.status === 'Registration Closed') && (
                        <button
                          type="button"
                          onClick={() => toggleWorkshopRegistrationOpen(ws.id)}
                          className="px-3 py-1.5 rounded border border-light-outline-variant font-label text-[12px] font-semibold hover:bg-light-surface-container-low"
                        >
                          {ws.status === 'Registration Closed' ? 'Reopen Reg' : 'Close Reg'}
                        </button>
                      )}
                      {ws.status !== 'Cancelled' && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedWsId(ws.id);
                            setCancelWsReason('');
                            setCancelWsOpen(true);
                          }}
                          className="px-3 py-1.5 rounded border border-light-outline-variant text-light-error font-label text-[12px] font-semibold hover:bg-light-error-container/40"
                        >
                          Cancel Event
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {studioView === 'team' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Team Delegation (FR-TEAM-01..04) */}
            <section className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-headline text-[20px] font-semibold text-light-on-surface">
                    Team Delegation
                  </h2>
                  <p className="font-body text-[12px] text-light-on-surface-variant">
                    Free plan allows 1 organizer plus {planConfig.freeMaxTeamMembers} team members.
                  </p>
                </div>
              </div>

              {teamError && (
                <div className="p-3 rounded bg-warning-container text-on-warning-container text-[12px] flex items-center justify-between gap-2">
                  <span>{teamError}</span>
                  {org.plan === 'free' && (
                    <button
                      type="button"
                      onClick={() => {
                        upgradeOrganizationPlan(org.id);
                        setTeamError(null);
                      }}
                      className="underline font-semibold shrink-0"
                    >
                      Upgrade Plan
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Member name"
                  className="rounded border border-light-outline-variant px-3 py-2 text-[13px] focus:border-light-primary focus:outline-none"
                />
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="Email address"
                  className="rounded border border-light-outline-variant px-3 py-2 text-[13px] focus:border-light-primary focus:outline-none"
                />
                <div className="flex gap-2">
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as 'committee' | 'volunteer')}
                    className="flex-1 rounded border border-light-outline-variant px-2 py-2 text-[13px] focus:border-light-primary focus:outline-none"
                  >
                    <option value="committee">Committee</option>
                    <option value="volunteer">Volunteer</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const res = inviteTeamMember(inviteEmail, inviteName, inviteRole);
                      if (!res.ok) {
                        setTeamError(res.message);
                      } else {
                        setTeamError(null);
                        setInviteName('');
                        setInviteEmail('');
                      }
                    }}
                    className="px-3.5 py-2 rounded bg-light-primary text-light-on-primary font-label text-[12px] font-semibold"
                  >
                    Invite
                  </button>
                </div>
              </div>

              <div className="divide-y divide-light-surface-container">
                {teamMembers.map((tm) => (
                  <div key={tm.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-title text-[14px] font-semibold text-light-on-surface">
                        {tm.name}{' '}
                        <span className="font-body text-[12px] text-light-primary capitalize">
                          • {tm.role}
                        </span>
                      </p>
                      <p className="font-body text-[12px] text-light-on-surface-variant">
                        {tm.email} • {tm.status}
                      </p>
                    </div>
                    {tm.role !== 'organizer' && tm.status !== 'Revoked' && (
                      <button
                        type="button"
                        onClick={() => revokeTeamMember(tm.id)}
                        className="text-light-error hover:underline font-label text-[12px] font-semibold"
                      >
                        Revoke
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Organization Profile & Plan (FR-ORG-01, FR-PLAN-01..03) */}
            <section className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-4">
              <h2 className="font-headline text-[20px] font-semibold text-light-on-surface">
                Organization &amp; Plan
              </h2>
              <div className="p-4 rounded bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between gap-3">
                <div>
                  <span className="font-label text-[12px] font-semibold text-light-primary uppercase">
                    {org.plan} Tier
                  </span>
                  <p className="font-body text-[12px] text-light-on-surface-variant">
                    {org.plan === 'free'
                      ? `${publishedDecCount}/${planConfig.freeMonthlyPublishLimit} monthly workshops • Max ${planConfig.freeMaxSeatsPerWorkshop} seats`
                      : 'Unlimited workshops, unlimited seats, full trend history'}
                  </p>
                </div>
                {org.plan === 'free' && (
                  <button
                    type="button"
                    onClick={() => upgradeOrganizationPlan(org.id)}
                    className="px-3.5 py-2 rounded bg-light-secondary text-light-on-secondary font-label text-[12px] font-semibold shrink-0"
                  >
                    Upgrade
                  </button>
                )}
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-semibold">Contact Email</span>
                <input
                  type="email"
                  value={orgEmail}
                  onChange={(e) => setOrgEmail(e.target.value)}
                  className="rounded border border-light-outline-variant px-3 py-2 text-[13px]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-semibold">Organization Description</span>
                <textarea
                  rows={3}
                  value={orgDesc}
                  onChange={(e) => setOrgDesc(e.target.value)}
                  className="rounded border border-light-outline-variant px-3 py-2 text-[13px]"
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  updateOrganizationProfile(org.id, {
                    contactEmail: orgEmail,
                    description: orgDesc,
                  })
                }
                className="self-end px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-[13px] font-semibold"
              >
                Save Org Profile
              </button>
            </section>
          </div>
        )}
      </main>

      {/* Adjust Capacity Modal (FR-CAP-05) */}
      {capModalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-light-scrim/50 flex items-center justify-center p-4">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md max-w-md w-full p-6 flex flex-col gap-4">
            <h3 className="font-headline text-[18px] font-semibold text-light-on-surface">
              Adjust Workshop Capacity
            </h3>
            <p className="font-body text-[13px] text-light-on-surface-variant">
              Currently {metrics.seatsUsed} seats used. Increasing capacity promotes waitlisted participants in FIFO order.
            </p>
            <input
              type="number"
              min={metrics.seatsUsed}
              max={1000}
              value={newCapValue}
              onChange={(e) => setNewCapValue(Number(e.target.value))}
              className="rounded border border-light-outline-variant px-3.5 py-2.5 text-[14px] tabular-nums"
            />
            {capError && (
              <p className="text-[12px] text-light-error">{capError}</p>
            )}
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setCapModalOpen(false)}
                className="px-4 py-2 rounded border border-light-outline-variant font-label text-[13px] font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = adjustWorkshopCapacity(selectedWs.id, newCapValue);
                  if (!res.ok) setCapError(res.message);
                  else setCapModalOpen(false);
                }}
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-[13px] font-semibold"
              >
                Update Capacity
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Remove Registrant Modal (FR-RM-03) */}
      {removeTarget && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-light-scrim/50 flex items-center justify-center p-4">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md max-w-md w-full p-6 flex flex-col gap-4">
            <h3 className="font-headline text-[18px] font-semibold text-light-on-surface">
              Remove {removeTarget.name}?
            </h3>
            <p className="font-body text-[13px] text-light-on-surface-variant">
              Their seat will be released to the waitlist and an email will be sent with your reason.
            </p>
            <input
              type="text"
              value={removeReason}
              onChange={(e) => setRemoveReason(e.target.value)}
              placeholder="Reason for removal (e.g. duplicate entry)"
              className="rounded border border-light-outline-variant px-3.5 py-2.5 text-[14px]"
            />
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setRemoveTarget(null)}
                className="px-4 py-2 rounded border border-light-outline-variant font-label text-[13px] font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  removeRegistrant(removeTarget.id, removeReason || 'Removed by organizer');
                  setRemoveTarget(null);
                }}
                className="px-4 py-2 rounded bg-light-error text-light-on-error font-label text-[13px] font-semibold"
              >
                Remove Participant
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Registrant On-Behalf Modal (FR-RM-04) */}
      {addRegOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-light-scrim/50 flex items-center justify-center p-4">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md max-w-md w-full p-6 flex flex-col gap-4">
            <h3 className="font-headline text-[18px] font-semibold text-light-on-surface">
              Add Registrant Manually
            </h3>
            <input
              type="text"
              value={addRegName}
              onChange={(e) => setAddRegName(e.target.value)}
              placeholder="Participant full name"
              className="rounded border border-light-outline-variant px-3.5 py-2.5 text-[14px]"
            />
            <input
              type="email"
              value={addRegEmail}
              onChange={(e) => setAddRegEmail(e.target.value)}
              placeholder="Participant email"
              className="rounded border border-light-outline-variant px-3.5 py-2.5 text-[14px]"
            />
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setAddRegOpen(false)}
                className="px-4 py-2 rounded border border-light-outline-variant font-label text-[13px] font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = addRegistrantOnBehalf(selectedWs.id, addRegName, addRegEmail);
                  if (res.ok) {
                    setAddRegName('');
                    setAddRegEmail('');
                    setAddRegOpen(false);
                  }
                }}
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-[13px] font-semibold"
              >
                Confirm Addition
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Broadcast Modal (FR-RM-06) */}
      {broadcastOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-light-scrim/50 flex items-center justify-center p-4">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md max-w-md w-full p-6 flex flex-col gap-4">
            <h3 className="font-headline text-[18px] font-semibold text-light-on-surface">
              Message Registrants
            </h3>
            <select
              value={broadcastAudience}
              onChange={(e) => setBroadcastAudience(e.target.value)}
              className="rounded border border-light-outline-variant px-3 py-2 text-[14px]"
            >
              <option>All Confirmed</option>
              <option>All Waitlisted</option>
              <option>All Active Registrants</option>
            </select>
            <textarea
              rows={4}
              value={broadcastText}
              onChange={(e) => setBroadcastText(e.target.value)}
              placeholder="Write your update (max 2,000 characters)..."
              className="rounded border border-light-outline-variant p-3 text-[14px]"
            />
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setBroadcastOpen(false)}
                className="px-4 py-2 rounded border border-light-outline-variant font-label text-[13px] font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = sendBroadcast(selectedWs.id, broadcastAudience, broadcastText);
                  if (res.ok) {
                    setBroadcastText('');
                    setBroadcastOpen(false);
                  }
                }}
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-[13px] font-semibold"
              >
                Send Update
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Workshop Modal (FR-WS-05) */}
      {cancelWsOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-light-scrim/50 flex items-center justify-center p-4">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md max-w-md w-full p-6 flex flex-col gap-4">
            <h3 className="font-headline text-[18px] font-semibold text-light-error">
              Cancel {selectedWs.title}?
            </h3>
            <p className="font-body text-[13px] text-light-on-surface-variant">
              This action is irreversible. All active registrations will be cancelled and notified with your reason.
            </p>
            <input
              type="text"
              value={cancelWsReason}
              onChange={(e) => setCancelWsReason(e.target.value)}
              placeholder="Reason for cancellation (required)"
              className="rounded border border-light-outline-variant px-3.5 py-2.5 text-[14px]"
            />
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setCancelWsOpen(false)}
                className="px-4 py-2 rounded border border-light-outline-variant font-label text-[13px] font-semibold"
              >
                Keep Workshop
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = cancelWorkshop(selectedWs.id, cancelWsReason);
                  if (res.ok) setCancelWsOpen(false);
                }}
                className="px-4 py-2 rounded bg-light-error text-light-on-error font-label text-[13px] font-semibold"
              >
                Cancel Workshop
              </button>
            </div>
          </div>
        </div>
      )}

      {passModal && (
        <CheckInPassModal
          title={passModal.title}
          code={passModal.code}
          holderName={passModal.holderName}
          venue={selectedWs.venue}
          dateLabel={selectedWs.dateLabel}
          onClose={() => setPassModal(null)}
        />
      )}

      <AppFooter />
    </div>
  );
};
