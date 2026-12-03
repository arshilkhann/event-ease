import React, { useState } from 'react';
import {
  AppFooter,
  AppHeader,
  CheckInPassModal,
  MaterialIcon,
  QrCodeGraphic,
} from '../components/SharedUI';
import { useEventEase } from '../store/EventEaseContext';
import {
  downloadWorkshopIcs,
  getWorkshopMetrics,
  isWorkshopOverlapping,
} from '../utils/eventEaseHelpers';

export const WorkshopDetailScreen: React.FC<{ workshopId: string }> = ({ workshopId }) => {
  const {
    workshops,
    registrations,
    currentUser,
    navigate,
    registerForWorkshop,
    joinWaitlist,
    cancelRegistration,
    confirmWaitlistOffer,
    flagWorkshop,
    showToast,
  } = useEventEase();

  const [customAnswers, setCustomAnswers] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [shareCopied, setShareCopied] = useState(false);
  const [icsAdded, setIcsAdded] = useState(false);
  const [passModalOpen, setPassModalOpen] = useState(false);

  const workshop = workshops.find((w) => w.id === workshopId);

  if (!workshop || (workshop.status === 'Draft' && currentUser?.role !== 'organizer' && currentUser?.role !== 'admin')) {
    return (
      <div className="min-h-screen flex flex-col bg-light-surface">
        <AppHeader activeScreen="workshop-detail" />
        <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-16 text-center flex flex-col items-center gap-4">
          <MaterialIcon name="search_off" className="text-[40px] text-light-outline" />
          <h1 className="font-headline text-[24px] font-semibold text-light-on-surface">
            Workshop not found
          </h1>
          <p className="font-body text-[14px] text-light-on-surface-variant">
            This workshop may be unpublished, removed, or the link may be incorrect.
          </p>
          <button
            type="button"
            onClick={() => navigate({ screen: 'discovery' })}
            className="px-5 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-[14px] font-semibold"
          >
            Browse All Workshops
          </button>
        </main>
        <AppFooter />
      </div>
    );
  }

  const metrics = getWorkshopMetrics(workshop, registrations);
  const userReg = currentUser
    ? registrations.find(
        (r) =>
          r.workshopId === workshop.id &&
          r.userId === currentUser.id &&
          !r.isPast &&
          r.status !== 'Cancelled' &&
          r.status !== 'Removed' &&
          r.status !== 'Expired'
      )
    : undefined;

  const isIneligible =
    Boolean(currentUser) &&
    workshop.eligibility === 'Campus Only' &&
    currentUser?.institutionId !== workshop.institutionId &&
    currentUser?.role !== 'organizer' &&
    currentUser?.role !== 'admin';

  // Schedule clash detection (FR-REG-07)
  const clashingWorkshop = currentUser
    ? registrations
        .filter(
          (r) =>
            r.userId === currentUser.id &&
            !r.isPast &&
            (r.status === 'Confirmed' || r.status === 'Offered') &&
            r.workshopId !== workshop.id
        )
        .map((r) => workshops.find((w) => w.id === r.workshopId))
        .find((other) => other && isWorkshopOverlapping(workshop, other))
    : undefined;

  const handleRegister = () => {
    setErrorMsg(null);
    if (workshop.customQuestions) {
      for (const q of workshop.customQuestions) {
        if (q.required && !(customAnswers[q.id] || '').trim()) {
          setErrorMsg(`Please answer required question: "${q.label}"`);
          return;
        }
      }
    }
    const res = registerForWorkshop(workshop.id, customAnswers);
    if (!res.ok) {
      setErrorMsg(res.message);
    }
  };

  const handleJoinWaitlist = () => {
    setErrorMsg(null);
    const res = joinWaitlist(workshop.id);
    if (!res.ok) {
      setErrorMsg(res.message);
    }
  };

  const handleShare = () => {
    const shareUrl = `${window.location.origin}/#workshop/${workshop.id}`;
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setShareCopied(true);
    showToast('Shareable workshop link copied');
    setTimeout(() => setShareCopied(false), 2000);
  };

  const handleAddToCalendar = () => {
    downloadWorkshopIcs(workshop);
    setIcsAdded(true);
    showToast('Downloaded .ics calendar file');
    setTimeout(() => setIcsAdded(false), 2000);
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <AppHeader activeScreen="workshop-detail" />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 py-6 flex flex-col gap-5">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-light-on-surface-variant">
          <button
            type="button"
            onClick={() => navigate({ screen: 'discovery' })}
            className="inline-flex items-center gap-1 hover:text-light-primary transition-colors font-label text-[12px] font-semibold"
          >
            <MaterialIcon name="arrow_back" className="text-[16px]" />
            All Workshops
          </button>
          <span aria-hidden="true">/</span>
          <span className="font-body text-[12px] text-light-on-surface truncate">
            {workshop.title}
          </span>
        </nav>

        {workshop.status === 'Cancelled' && (
          <div className="p-4 rounded-md bg-light-error-container text-light-on-error-container border border-light-error/30 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <MaterialIcon name="cancel" className="text-[20px]" />
              <div>
                <p className="font-title text-[14px] font-semibold">This workshop has been cancelled</p>
                {workshop.cancelReason && (
                  <p className="font-body text-[12px]">Reason: {workshop.cancelReason}</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Two-Column Detail + Sticky Registration */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column */}
          <div className="lg:col-span-8 flex flex-col gap-6">
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
              {workshop.coverImage && (
                <img
                  src={workshop.coverImage}
                  alt={workshop.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-64 md:h-80 object-cover"
                />
              )}
              <div className="p-5 md:p-6 flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-label text-[12px] font-semibold px-2.5 py-1 rounded-full bg-light-surface-variant text-light-primary">
                    {workshop.category}
                  </span>
                  <span className="font-label text-[12px] font-semibold px-2.5 py-1 rounded-full bg-success-container text-on-success-container">
                    {workshop.eligibility === 'Open to All'
                      ? 'Open to All Institutions'
                      : `${workshop.institutionName} Only`}
                  </span>
                  <span
                    className={`font-label text-[12px] font-semibold px-2.5 py-1 rounded-full tabular-nums ${
                      metrics.isFull
                        ? 'bg-light-error-container text-light-on-error-container'
                        : metrics.seatsLeft <= 6
                          ? 'bg-warning-container text-on-warning-container'
                          : 'bg-success-container text-on-success-container'
                    }`}
                  >
                    {metrics.isFull ? 'Full • Waitlist' : `${metrics.seatsLeft} seats left`}
                  </span>
                </div>

                <h1 className="font-headline text-[28px] leading-[34px] md:text-[36px] md:leading-[42px] tracking-[-0.5px] font-bold text-light-on-surface text-balance">
                  {workshop.title}
                </h1>

                <div className="flex items-center justify-between flex-wrap gap-4 pt-3 border-t border-light-surface-container">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-[16px] font-semibold">
                      {workshop.orgInitials}
                    </div>
                    <div>
                      <p className="font-title text-[14px] font-semibold text-light-on-surface">
                        {workshop.orgName}
                      </p>
                      <p className="font-body text-[12px] text-light-on-surface-variant">
                        Hosted by {workshop.hostName} • Verified Campus Organization
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleShare}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors font-label text-[12px] font-semibold whitespace-nowrap"
                    >
                      <MaterialIcon name="share" className="text-[16px]" />
                      {shareCopied ? 'Link Copied' : 'Share Link'}
                    </button>
                    <button
                      type="button"
                      onClick={handleAddToCalendar}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors font-label text-[12px] font-semibold whitespace-nowrap"
                    >
                      <MaterialIcon name="calendar_add_on" className="text-[16px]" />
                      {icsAdded ? 'Added (.ics)' : 'Add to Calendar'}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* About & Prerequisites */}
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 md:p-6 flex flex-col gap-4">
              <h2 className="font-headline text-[22px] leading-[28px] font-semibold text-light-on-surface">
                About this workshop
              </h2>
              <p className="font-body text-[16px] leading-[24px] text-light-on-surface-variant max-w-prose">
                {workshop.description}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="p-4 rounded bg-light-surface-container-low flex flex-col gap-1">
                  <span className="font-label text-[12px] font-semibold text-light-primary">
                    What we provide
                  </span>
                  <span className="font-body text-[14px] text-light-on-surface">
                    {workshop.whatWeProvide || 'Lab materials and exercise guide.'}
                  </span>
                </div>
                <div className="p-4 rounded bg-light-surface-container-low flex flex-col gap-1">
                  <span className="font-label text-[12px] font-semibold text-light-primary">
                    What to bring
                  </span>
                  <span className="font-body text-[14px] text-light-on-surface">
                    {workshop.whatToBring || 'Laptop and student ID.'}
                  </span>
                </div>
              </div>
              {workshop.meetingLink && (
                <div className="p-3.5 rounded bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between gap-3">
                  <span className="font-body text-[13px] text-light-on-surface-variant">
                    Stream link (informational): <span className="font-mono text-light-primary">{workshop.meetingLink}</span>
                  </span>
                </div>
              )}
            </section>

            {/* Session Agenda */}
            {workshop.agenda && workshop.agenda.length > 0 && (
              <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 md:p-6 flex flex-col gap-4">
                <h2 className="font-headline text-[22px] leading-[28px] font-semibold text-light-on-surface">
                  Session agenda
                </h2>
                <ol className="flex flex-col divide-y divide-light-surface-container">
                  {workshop.agenda.map((item, idx) => (
                    <li key={idx} className="py-3 flex items-baseline gap-4">
                      <span className="font-mono text-[12px] text-light-primary w-20 shrink-0 tabular-nums">
                        {item.time}
                      </span>
                      <div>
                        <p className="font-title text-[14px] font-semibold text-light-on-surface">
                          {item.title}
                        </p>
                        <p className="font-body text-[12px] text-light-on-surface-variant">
                          {item.subtitle}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            <div className="flex items-center justify-between text-[12px] text-light-on-surface-variant px-1">
              <button
                type="button"
                onClick={() => navigate({ screen: 'help', supportWorkshopId: workshop.id })}
                className="hover:text-light-primary underline font-label font-semibold"
              >
                Need help with registration?
              </button>
              <button
                type="button"
                onClick={() => setReportModalOpen(true)}
                className="hover:text-light-error font-label font-semibold inline-flex items-center gap-1"
              >
                <MaterialIcon name="flag" className="text-[14px]" />
                Report workshop
              </button>
            </div>
          </div>

          {/* Right Column: Sticky Registration & Capacity Card */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 flex flex-col gap-4">
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-4">
              {/* Live Capacity Bar */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-title text-[16px] font-semibold text-light-on-surface tabular-nums">
                    {metrics.isFull
                      ? `Full (${workshop.capacity} seats)`
                      : `${metrics.seatsLeft} of ${workshop.capacity} seats left`}
                  </span>
                  <span className="font-mono text-[12px] text-light-secondary tabular-nums">
                    {metrics.seatsUsed}/{workshop.capacity}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-light-surface-container-high overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      metrics.isFull ? 'bg-light-error' : 'bg-light-secondary'
                    }`}
                    style={{ width: `${metrics.fillPercent}%` }}
                  />
                </div>
                <p className="font-body text-[12px] text-light-on-surface-variant">
                  {workshop.waitlistEnabled
                    ? `Waitlist enabled automatically once full (${metrics.waitlistCount} waiting). Free to attend.`
                    : 'Free to attend.'}
                </p>
              </div>

              {/* Key Logistics */}
              <div className="py-4 border-y border-light-surface-container flex flex-col gap-3">
                <div className="flex items-start gap-3">
                  <MaterialIcon name="calendar_today" className="text-[18px] text-light-primary mt-0.5" />
                  <div>
                    <p className="font-title text-[14px] font-semibold text-light-on-surface">
                      {workshop.dateLabel}
                    </p>
                    <p className="font-body text-[12px] text-light-on-surface-variant tabular-nums">
                      {workshop.timeLabel}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MaterialIcon name="location_on" className="text-[18px] text-light-primary mt-0.5" />
                  <div>
                    <p className="font-title text-[14px] font-semibold text-light-on-surface">
                      {workshop.venue}
                    </p>
                    <p className="font-body text-[12px] text-light-on-surface-variant">
                      {workshop.venueDetail}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MaterialIcon name="timer" className="text-[18px] text-light-primary mt-0.5" />
                  <div>
                    <p className="font-title text-[14px] font-semibold text-light-on-surface">
                      Registration closes
                    </p>
                    <p className="font-body text-[12px] text-light-on-surface-variant tabular-nums">
                      2 hours before start (IST)
                    </p>
                  </div>
                </div>
              </div>

              {/* Clash warning (FR-REG-07) */}
              {clashingWorkshop && !userReg && (
                <div className="p-3 rounded bg-warning-container text-on-warning-container text-[12px] flex items-start gap-2">
                  <MaterialIcon name="warning" className="text-[16px] shrink-0 mt-0.5" />
                  <span>
                    Schedule overlap with <strong>{clashingWorkshop.title}</strong> ({clashingWorkshop.timeLabel}). You can still register.
                  </span>
                </div>
              )}

              {errorMsg && (
                <div className="p-3 rounded bg-light-error-container text-light-on-error-container text-[12px]">
                  {errorMsg}
                </div>
              )}

              {/* State-driven Registration Panel */}
              {workshop.status === 'Cancelled' ? (
                <div className="p-3 rounded bg-light-surface-container-low text-light-on-surface-variant text-[13px] text-center">
                  Registration closed — workshop cancelled.
                </div>
              ) : workshop.status === 'Registration Closed' ? (
                <div className="p-3 rounded bg-light-surface-container-low text-light-on-surface-variant text-[13px] text-center">
                  Registration is closed for this workshop.
                </div>
              ) : userReg?.status === 'Confirmed' || userReg?.status === 'Attended' ? (
                <div className="flex flex-col gap-4">
                  <div className="p-4 rounded bg-success-container text-on-success-container flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <MaterialIcon name="check_circle" className="text-[18px]" />
                      <span className="font-title text-[16px] font-semibold">
                        {userReg.status === 'Attended' ? 'Attended' : 'Seat Confirmed'}
                      </span>
                    </div>
                    <p className="font-body text-[12px]">
                      Confirmation email sent to {currentUser?.email}
                    </p>
                  </div>

                  <div className="p-4 rounded border border-light-outline-variant bg-light-surface-container-low flex items-center justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
                        Check-in Code
                      </span>
                      <p className="font-mono text-[22px] leading-[28px] font-semibold text-light-primary tabular-nums">
                        {userReg.checkInCode}
                      </p>
                      <button
                        type="button"
                        onClick={() => setPassModalOpen(true)}
                        className="mt-1 inline-flex items-center gap-1 font-label text-[12px] font-semibold text-light-primary hover:underline text-left"
                      >
                        <MaterialIcon name="qr_code_2" className="text-[15px]" />
                        View &amp; Download QR Pass
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPassModalOpen(true)}
                      aria-label="Enlarge QR check-in pass"
                      className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                    >
                      <QrCodeGraphic code={userReg.checkInCode} size={84} />
                    </button>
                  </div>

                  {userReg.status === 'Confirmed' && (
                    <button
                      type="button"
                      onClick={() => setConfirmCancelOpen(true)}
                      className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-error hover:bg-light-error-container/40 transition-colors font-label text-[14px] font-semibold"
                    >
                      Cancel Registration
                    </button>
                  )}
                </div>
              ) : userReg?.status === 'Offered' ? (
                <div className="flex flex-col gap-3">
                  <div className="p-4 rounded bg-warning-container text-on-warning-container">
                    <p className="font-title text-[15px] font-semibold">Waitlist Seat Offered</p>
                    <p className="font-body text-[12px]">
                      {userReg.offerExpiresLabel || 'Confirm within 24 hours to claim your seat.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => confirmWaitlistOffer(userReg.id)}
                    className="w-full py-3 rounded bg-light-secondary text-light-on-secondary hover:bg-light-tertiary font-label text-[14px] font-semibold"
                  >
                    Confirm Offered Seat
                  </button>
                </div>
              ) : userReg?.status === 'Waitlisted' ? (
                <div className="flex flex-col gap-3">
                  <div className="p-4 rounded bg-warning-container text-on-warning-container">
                    <p className="font-title text-[15px] font-semibold">
                      Waitlisted (#{userReg.waitlistPosition || 1})
                    </p>
                    <p className="font-body text-[12px]">
                      You will receive an email offer automatically if a seat opens.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => cancelRegistration(userReg.id)}
                    className="w-full py-2.5 rounded border border-light-outline-variant text-light-error hover:bg-light-error-container/40 font-label text-[13px] font-semibold"
                  >
                    Leave Waitlist
                  </button>
                </div>
              ) : isIneligible ? (
                <div className="p-4 rounded bg-light-error-container text-light-on-error-container text-[13px]">
                  This workshop is restricted to <strong>{workshop.institutionName}</strong> students. Your profile ({currentUser?.institutionName}) is not eligible.
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {currentUser ? (
                    <div className="p-3 rounded bg-light-surface-container-low flex flex-col gap-0.5">
                      <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
                        Registering as
                      </span>
                      <span className="font-title text-[14px] font-semibold text-light-on-surface">
                        {currentUser.name}
                      </span>
                      <span className="font-body text-[12px] text-light-on-surface-variant">
                        {currentUser.email} • {currentUser.courseYear}
                      </span>
                    </div>
                  ) : (
                    <div className="p-3 rounded bg-light-surface-container-low text-[12px] text-light-on-surface-variant">
                      Sign in with your email to reserve a seat or join the waitlist.
                    </div>
                  )}

                  {workshop.customQuestions &&
                    workshop.customQuestions.length > 0 &&
                    !metrics.isFull && (
                      <div className="flex flex-col gap-2">
                        {workshop.customQuestions.map((q) => (
                          <label key={q.id} className="flex flex-col gap-1">
                            <span className="font-label text-[12px] font-semibold text-light-on-surface">
                              {q.label} {q.required && <span className="text-light-error">*</span>}
                            </span>
                            <input
                              type="text"
                              value={customAnswers[q.id] || ''}
                              onChange={(e) =>
                                setCustomAnswers((prev) => ({
                                  ...prev,
                                  [q.id]: e.target.value,
                                }))
                              }
                              placeholder="Your answer..."
                              className="rounded border border-light-outline-variant px-3 py-2 text-[13px] focus:border-light-primary focus:outline-none"
                            />
                          </label>
                        ))}
                      </div>
                    )}

                  {metrics.isFull ? (
                    <button
                      type="button"
                      onClick={handleJoinWaitlist}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-light-secondary text-light-on-secondary hover:bg-light-tertiary transition-colors font-label text-[14px] font-semibold"
                    >
                      Join Waitlist
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleRegister}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-light-secondary text-light-on-secondary hover:bg-light-tertiary transition-colors font-label text-[14px] font-semibold"
                    >
                      {currentUser ? 'Register for Workshop' : 'Sign In to Register'}
                    </button>
                  )}

                  <p className="font-body text-[12px] text-center text-light-on-surface-variant">
                    Instant seat confirmation. Free cancellation until start time.
                  </p>
                </div>
              )}
            </div>
          </aside>
        </div>
      </main>

      {/* Cancel confirmation dialog (FR-REG-05) */}
      {confirmCancelOpen && userReg && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-light-scrim/50 flex items-center justify-center p-4"
        >
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md max-w-md w-full p-6 flex flex-col gap-4">
            <h3 className="font-headline text-[18px] font-semibold text-light-on-surface">
              Cancel your registration?
            </h3>
            <p className="font-body text-[14px] text-light-on-surface-variant">
              Your seat in <strong>{workshop.title}</strong> will be released immediately to the next person on the waitlist, and check-in code{' '}
              <span className="font-mono">{userReg.checkInCode}</span> will become invalid.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmCancelOpen(false)}
                className="px-4 py-2 rounded border border-light-outline-variant text-light-on-surface font-label text-[13px] font-semibold"
              >
                Keep Seat
              </button>
              <button
                type="button"
                onClick={() => {
                  cancelRegistration(userReg.id);
                  setConfirmCancelOpen(false);
                }}
                className="px-4 py-2 rounded bg-light-error text-light-on-error font-label text-[13px] font-semibold"
              >
                Confirm Cancellation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report abuse dialog (FR-ADM-06) */}
      {reportModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-light-scrim/50 flex items-center justify-center p-4"
        >
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md max-w-md w-full p-6 flex flex-col gap-4">
            <h3 className="font-headline text-[18px] font-semibold text-light-on-surface">
              Report workshop
            </h3>
            <textarea
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Describe the policy or safety issue..."
              className="w-full rounded border border-light-outline-variant p-3 text-[14px] focus:border-light-primary focus:outline-none"
            />
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setReportModalOpen(false)}
                className="px-4 py-2 rounded border border-light-outline-variant font-label text-[13px] font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (reportReason.trim()) {
                    flagWorkshop(workshop.id, reportReason.trim());
                    setReportReason('');
                    setReportModalOpen(false);
                  }
                }}
                className="px-4 py-2 rounded bg-light-error text-light-on-error font-label text-[13px] font-semibold"
              >
                Submit Report
              </button>
            </div>
          </div>
        </div>
      )}

      {passModalOpen && userReg && currentUser && (
        <CheckInPassModal
          title={workshop.title}
          code={userReg.checkInCode}
          holderName={currentUser.name}
          venue={workshop.venue}
          dateLabel={workshop.dateLabel}
          onClose={() => setPassModalOpen(false)}
        />
      )}

      <AppFooter />
    </div>
  );
};
