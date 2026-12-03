import React, { useState } from 'react';
import { AppFooter, MaterialIcon } from '../components/SharedUI';
import { useEventEase } from '../store/EventEaseContext';
import { getWorkshopMetrics } from '../utils/eventEaseHelpers';

export const FacultyApprovalScreen: React.FC = () => {
  const { workshops, registrations, navigate, decideApproval } = useEventEase();
  const [viewMode, setViewMode] = useState<'queue' | 'overview'>('queue');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [decidedHistory, setDecidedHistory] = useState<
    Record<string, 'Approved & Published' | 'Returned to Draft'>
  >({});

  const pendingWorkshops = workshops.filter(
    (w) => w.status === 'Pending Approval' || decidedHistory[w.id]
  );
  const activePendingCount = workshops.filter((w) => w.status === 'Pending Approval').length;
  const institutionWorkshops = workshops.filter((w) => w.institutionId === 'inst_bit');

  const handleDecision = (wsId: string, decision: 'approve' | 'reject') => {
    const note = notes[wsId] || '';
    const res = decideApproval(wsId, decision, note);
    if (!res.ok) {
      setErrors((prev) => ({ ...prev, [wsId]: res.message }));
      return;
    }
    setErrors((prev) => {
      const next = { ...prev };
      delete next[wsId];
      return next;
    });
    setDecidedHistory((prev) => ({
      ...prev,
      [wsId]: decision === 'approve' ? 'Approved & Published' : 'Returned to Draft',
    }));
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      {/* Faculty Header matching Faculty_Approval_Queue.html */}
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
              <span className="font-headline text-[18px] font-semibold text-light-on-surface">
                Event Ease
              </span>
            </button>

            <nav aria-label="Faculty" className="hidden md:flex items-center gap-1">
              <button
                type="button"
                onClick={() => navigate({ screen: 'discovery' })}
                className="px-3.5 py-2 rounded font-label text-[14px] font-semibold text-light-on-surface-variant hover:bg-light-surface-container-low whitespace-nowrap"
              >
                Browse Workshops
              </button>
              <button
                type="button"
                onClick={() => setViewMode('queue')}
                className={`px-3.5 py-2 rounded font-label text-[14px] font-semibold whitespace-nowrap ${
                  viewMode === 'queue'
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                }`}
              >
                Approval Queue
              </button>
              <button
                type="button"
                onClick={() => setViewMode('overview')}
                className={`px-3.5 py-2 rounded font-label text-[14px] font-semibold whitespace-nowrap ${
                  viewMode === 'overview'
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                }`}
              >
                Institution Oversight
              </button>
              <button
                type="button"
                onClick={() => navigate({ screen: 'admin-console' })}
                className="px-3.5 py-2 rounded font-label text-[14px] font-semibold text-light-on-surface-variant hover:bg-light-surface-container-low whitespace-nowrap"
              >
                Admin
              </button>
            </nav>
          </div>
          <span className="font-label text-[12px] font-semibold text-light-on-surface-variant whitespace-nowrap">
            Dr. Rao • Faculty Coordinator
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 md:px-6 py-6 pb-20 flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="font-label text-[12px] font-semibold text-light-primary">
              Bengaluru Institute of Technology
            </span>
            <h1 className="font-headline text-[32px] md:text-[36px] leading-[42px] font-bold text-light-on-surface">
              Faculty Approval Queue
            </h1>
            <p className="font-body text-[16px] text-light-on-surface-variant">
              Review student-run workshops for venue, schedule, and eligibility before they go live.
            </p>
          </div>
          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={() => setViewMode('queue')}
              className={`px-3 py-1.5 rounded font-label text-[12px] font-semibold ${
                viewMode === 'queue'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'border border-light-outline-variant'
              }`}
            >
              Queue
            </button>
            <button
              type="button"
              onClick={() => setViewMode('overview')}
              className={`px-3 py-1.5 rounded font-label text-[12px] font-semibold ${
                viewMode === 'overview'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'border border-light-outline-variant'
              }`}
            >
              Oversight
            </button>
          </div>
        </div>

        {viewMode === 'queue' ? (
          <section className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[22px] font-semibold text-light-on-surface">
                Awaiting decision
              </h2>
              <span className="font-label text-[12px] font-semibold px-2.5 py-1 rounded-full bg-warning-container text-on-warning-container tabular-nums">
                {activePendingCount} Pending
              </span>
            </div>

            {pendingWorkshops.length === 0 ? (
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-8 text-center">
                <p className="font-body text-[14px] text-light-on-surface-variant">
                  All submitted workshops have been reviewed.
                </p>
              </div>
            ) : (
              pendingWorkshops.map((ws) => {
                const decided = decidedHistory[ws.id];
                const isDone = Boolean(decided) || ws.status !== 'Pending Approval';

                return (
                  <article
                    key={ws.id}
                    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-4"
                  >
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div className="flex flex-col gap-1">
                        <span className="font-label text-[12px] font-semibold text-light-primary">
                          {ws.orgName} • {ws.submittedAgo || 'Submitted recently'}
                        </span>
                        <h3 className="font-headline text-[18px] font-semibold text-light-on-surface">
                          {ws.title}
                        </h3>
                        <p className="font-body text-[12px] text-light-on-surface-variant tabular-nums">
                          {ws.dateLabel} • {ws.timeLabel} • {ws.venue} • Cap: {ws.capacity} seats • {ws.eligibility}
                        </p>
                      </div>
                      <span
                        className={`font-label text-[12px] font-semibold px-2.5 py-1 rounded-full shrink-0 ${
                          decided === 'Approved & Published'
                            ? 'bg-success-container text-on-success-container'
                            : decided === 'Returned to Draft'
                              ? 'bg-light-error-container text-light-on-error-container'
                              : 'bg-warning-container text-on-warning-container'
                        }`}
                      >
                        {decided || ws.status}
                      </span>
                    </div>

                    {errors[ws.id] && (
                      <p className="text-[12px] text-light-error">{errors[ws.id]}</p>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-light-surface-container">
                      <input
                        type="text"
                        value={notes[ws.id] || ''}
                        disabled={isDone}
                        onChange={(e) =>
                          setNotes((prev) => ({ ...prev, [ws.id]: e.target.value }))
                        }
                        placeholder="Optional note or rejection reason (required to reject)..."
                        className="flex-1 rounded border border-light-outline-variant px-3.5 py-2 text-[12px] focus:border-light-primary focus:outline-none disabled:bg-light-surface-container-low"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isDone}
                          onClick={() => handleDecision(ws.id, 'reject')}
                          className="px-4 py-2 rounded border border-light-outline-variant text-light-error hover:bg-light-error-container/40 font-label text-[12px] font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          disabled={isDone}
                          onClick={() => handleDecision(ws.id, 'approve')}
                          className="px-5 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-[12px] font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          Approve &amp; Publish
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </section>
        ) : (
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="p-5 border-b border-light-outline-variant">
              <h2 className="font-headline text-[20px] font-semibold text-light-on-surface">
                Institution Workshop Oversight ({institutionWorkshops.length})
              </h2>
            </div>
            <div className="w-full overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant">
                      Workshop
                    </th>
                    <th className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant">
                      Club
                    </th>
                    <th className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant">
                      Schedule
                    </th>
                    <th className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant">
                      Status
                    </th>
                    <th className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant text-right">
                      Registrations / Attended
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-surface-container">
                  {institutionWorkshops.map((ws) => {
                    const m = getWorkshopMetrics(ws, registrations);
                    return (
                      <tr key={ws.id} className="hover:bg-light-surface-container-low/60">
                        <td className="px-4 py-3.5 font-title text-[14px] font-semibold text-light-on-surface">
                          {ws.title}
                        </td>
                        <td className="px-4 py-3.5 font-body text-[13px] text-light-on-surface-variant">
                          {ws.orgName}
                        </td>
                        <td className="px-4 py-3.5 font-body text-[12px] text-light-on-surface-variant tabular-nums">
                          {ws.dateLabel} • {ws.venue}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="font-label text-[12px] font-semibold px-2.5 py-0.5 rounded-full bg-light-surface-variant text-light-primary">
                            {ws.status}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-[12px] tabular-nums">
                          {m.seatsUsed}/{ws.capacity} ({m.checkedInCount} attended)
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      <AppFooter />
    </div>
  );
};
