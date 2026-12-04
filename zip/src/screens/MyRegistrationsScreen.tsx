import React, { useState } from 'react';
import { AppFooter, AppHeader, CheckInPassModal, MaterialIcon } from '../components/SharedUI';
import { PAST_WORKSHOPS_META } from '../data/seedData';
import { useEventEase } from '../store/EventEaseContext';

export const MyRegistrationsScreen: React.FC = () => {
  const {
    currentUser,
    workshops,
    registrations,
    navigate,
    confirmWaitlistOffer,
    declineWaitlistOffer,
    cancelRegistration,
  } = useEventEase();

  const [activeTab, setActiveTab] = useState<'upcoming' | 'past'>('upcoming');
  const [passModal, setPassModal] = useState<{
    title: string;
    code: string;
    venue?: string;
    dateLabel?: string;
  } | null>(null);
  const [cancelTarget, setCancelTarget] = useState<{ id: string; title: string } | null>(null);

  if (!currentUser) {
    return (
      <div className="min-h-screen flex flex-col bg-light-surface">
        <AppHeader activeScreen="my-registrations" />
        <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-16 text-center flex flex-col items-center gap-4">
          <MaterialIcon name="lock" className="text-[40px] text-light-primary" />
          <h1 className="font-headline text-[24px] font-semibold text-light-on-surface">
            Sign in to view My Registrations
          </h1>
          <p className="font-body text-[14px] text-light-on-surface-variant">
            Track your confirmed seats, waitlist offers, and venue check-in passes.
          </p>
          <button
            type="button"
            onClick={() =>
              navigate({ screen: 'auth', redirectAfterAuth: { screen: 'my-registrations' } })
            }
            className="px-5 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-[14px] font-semibold"
          >
            Sign In
          </button>
        </main>
        <AppFooter />
      </div>
    );
  }

  const userRegs = registrations.filter((r) => r.userId === currentUser.id);
  const upcomingRegs = userRegs.filter((r) => !r.isPast);
  const pastRegs = userRegs.filter((r) => r.isPast);

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <AppHeader activeScreen="my-registrations" />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 py-6 pb-20 flex flex-col gap-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-headline text-[32px] md:text-[36px] leading-[42px] font-bold text-light-on-surface">
              My Registrations
            </h1>
            <p className="font-body text-[16px] leading-[24px] text-light-on-surface-variant">
              Track your confirmed seats, waitlist offers, and venue check-in passes.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('upcoming')}
              className={`px-4 py-2 rounded-full font-label text-[12px] font-semibold tabular-nums transition-colors ${
                activeTab === 'upcoming'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-outline'
              }`}
            >
              Upcoming ({upcomingRegs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('past')}
              className={`px-4 py-2 rounded-full font-label text-[12px] font-semibold tabular-nums transition-colors ${
                activeTab === 'past'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-outline'
              }`}
            >
              Past ({pastRegs.length})
            </button>
          </div>
        </div>

        {activeTab === 'upcoming' ? (
          <section className="flex flex-col gap-4">
            {upcomingRegs.length === 0 ? (
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-10 text-center flex flex-col items-center gap-3">
                <MaterialIcon name="event_note" className="text-[36px] text-light-outline" />
                <h2 className="font-headline text-[20px] font-semibold text-light-on-surface">
                  No upcoming registrations yet
                </h2>
                <p className="font-body text-[14px] text-light-on-surface-variant">
                  Discover upcoming campus and city workshops to claim your first seat.
                </p>
                <button
                  type="button"
                  onClick={() => navigate({ screen: 'discovery' })}
                  className="px-5 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-[14px] font-semibold"
                >
                  Browse Workshops
                </button>
              </div>
            ) : (
              upcomingRegs.map((reg) => {
                const ws = workshops.find((w) => w.id === reg.workshopId);
                if (!ws) return null;

                if (reg.status === 'Offered') {
                  return (
                    <article
                      key={reg.id}
                      className="bg-light-surface-container-lowest border border-light-secondary rounded-md p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="flex flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-label text-[12px] font-semibold px-2.5 py-0.5 rounded-full bg-warning-container text-on-warning-container">
                            Seat Offered • {reg.offerExpiresLabel || '24h left to confirm'}
                          </span>
                          <span className="font-label text-[12px] font-semibold text-light-primary">
                            {ws.orgName}
                          </span>
                        </div>
                        <h2 className="font-headline text-[18px] font-semibold text-light-on-surface">
                          {ws.title}
                        </h2>
                        <p className="font-body text-[12px] text-light-on-surface-variant tabular-nums">
                          {ws.dateLabel} • {ws.timeLabel} • {ws.venue}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => declineWaitlistOffer(reg.id)}
                          className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-[14px] font-semibold"
                        >
                          Decline
                        </button>
                        <button
                          type="button"
                          onClick={() => confirmWaitlistOffer(reg.id)}
                          className="px-5 py-2 rounded bg-light-secondary text-light-on-secondary hover:bg-light-tertiary transition-colors font-label text-[14px] font-semibold"
                        >
                          Confirm Seat
                        </button>
                      </div>
                    </article>
                  );
                }

                const statusBadge =
                  reg.status === 'Confirmed' || reg.status === 'Attended'
                    ? 'bg-success-container text-on-success-container'
                    : reg.status === 'Waitlisted'
                      ? 'bg-warning-container text-on-warning-container'
                      : 'bg-light-error-container text-light-on-error-container';

                return (
                  <article
                    key={reg.id}
                    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`font-label text-[12px] font-semibold px-2.5 py-0.5 rounded-full ${statusBadge}`}
                        >
                          {reg.status === 'Waitlisted'
                            ? `Waitlisted #${reg.waitlistPosition || 1}`
                            : reg.status}
                        </span>
                        <span className="font-label text-[12px] font-semibold text-light-primary">
                          {ws.orgName}
                        </span>
                      </div>
                      <h2 className="font-headline text-[18px] font-semibold text-light-on-surface">
                        {ws.title}
                      </h2>
                      <p className="font-body text-[12px] text-light-on-surface-variant tabular-nums">
                        {ws.dateLabel} • {ws.timeLabel} • {ws.venue}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {(reg.status === 'Confirmed' || reg.status === 'Attended') && (
                        <button
                          type="button"
                          onClick={() =>
                            setPassModal({
                              title: ws.title,
                              code: reg.checkInCode,
                              venue: ws.venue,
                              dateLabel: ws.dateLabel,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-[14px] font-semibold"
                        >
                          <MaterialIcon name="qr_code_2" className="text-[16px]" />
                          Show Check-in Pass
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => navigate({ screen: 'workshop-detail', workshopId: ws.id })}
                        className="px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-[12px] font-semibold"
                      >
                        Details
                      </button>
                      {reg.status !== 'Cancelled' && reg.status !== 'Removed' && reg.status !== 'Attended' && (
                        <button
                          type="button"
                          onClick={() => setCancelTarget({ id: reg.id, title: ws.title })}
                          className="px-3.5 py-2 rounded border border-light-outline-variant text-light-error hover:bg-light-error-container/40 font-label text-[12px] font-semibold"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </section>
        ) : (
          <section className="flex flex-col gap-4">
            {pastRegs.map((reg) => {
              const meta = PAST_WORKSHOPS_META[reg.workshopId];
              const ws = workshops.find((w) => w.id === reg.workshopId);
              const title = ws?.title || meta?.title || 'Past Workshop';
              const orgName = ws?.orgName || meta?.orgName || 'Campus Organization';
              const targetId = ws?.id || meta?.linkWorkshopId || 'ws_esp32';

              return (
                <article
                  key={reg.id}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-label text-[12px] font-semibold px-2.5 py-0.5 rounded-full ${
                          reg.status === 'Attended'
                            ? 'bg-success-container text-on-success-container'
                            : 'bg-light-surface-container-high text-light-on-surface-variant'
                        }`}
                      >
                        {reg.status}
                      </span>
                      <span className="font-label text-[12px] font-semibold text-light-primary">
                        {orgName}
                      </span>
                    </div>
                    <h2 className="font-headline text-[18px] font-semibold text-light-on-surface">
                      {title}
                    </h2>
                    <p className="font-body text-[12px] text-light-on-surface-variant tabular-nums">
                      {reg.pastMeta || reg.registeredAt}
                    </p>
                  </div>
                  {reg.status === 'Attended' ? (
                    <button
                      type="button"
                      onClick={() => navigate({ screen: 'workshop-detail', workshopId: targetId })}
                      className="px-4 py-2 rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low shrink-0 font-label text-[12px] font-semibold"
                    >
                      View Summary
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => navigate({ screen: 'help' })}
                      className="px-4 py-2 rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low shrink-0 font-label text-[12px] font-semibold"
                    >
                      Need Help?
                    </button>
                  )}
                </article>
              );
            })}
          </section>
        )}
      </main>

      {passModal && (
        <CheckInPassModal
          title={passModal.title}
          code={passModal.code}
          holderName={currentUser.name}
          venue={passModal.venue}
          dateLabel={passModal.dateLabel}
          onClose={() => setPassModal(null)}
        />
      )}

      {cancelTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-light-scrim/50 flex items-center justify-center p-4"
        >
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md max-w-md w-full p-6 flex flex-col gap-4">
            <h3 className="font-headline text-[18px] font-semibold text-light-on-surface">
              Cancel registration?
            </h3>
            <p className="font-body text-[14px] text-light-on-surface-variant">
              Confirm cancellation for <strong>{cancelTarget.title}</strong>. Your seat will be offered to the next person in the waitlist.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="px-4 py-2 rounded border border-light-outline-variant font-label text-[13px] font-semibold"
              >
                Keep Seat
              </button>
              <button
                type="button"
                onClick={() => {
                  cancelRegistration(cancelTarget.id);
                  setCancelTarget(null);
                }}
                className="px-4 py-2 rounded bg-light-error text-light-on-error font-label text-[13px] font-semibold"
              >
                Cancel Registration
              </button>
            </div>
          </div>
        </div>
      )}

      <AppFooter />
    </div>
  );
};
