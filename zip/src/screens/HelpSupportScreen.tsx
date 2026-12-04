import React, { useEffect, useState } from 'react';
import { AppFooter, AppHeader } from '../components/SharedUI';
import { useEventEase } from '../store/EventEaseContext';

export const HelpSupportScreen: React.FC = () => {
  const { workshops, tickets, route, submitSupportTicket } = useEventEase();

  const [selectedWorkshopId, setSelectedWorkshopId] = useState<string>(
    route.supportWorkshopId || workshops[0]?.id || 'general'
  );
  const [description, setDescription] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  useEffect(() => {
    if (route.supportWorkshopId) {
      setSelectedWorkshopId(route.supportWorkshopId);
    }
  }, [route.supportWorkshopId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      setErrorMsg('Please describe the issue before submitting.');
      return;
    }
    setErrorMsg(null);
    const wsId = selectedWorkshopId === 'general' ? undefined : selectedWorkshopId;
    const ticket = submitSupportTicket(wsId, description.trim());
    setSubmittedRef(ticket.ref);
    setDescription('');
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <AppHeader activeScreen="help" />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 md:px-6 py-6 pb-20 flex flex-col gap-6">
        <div>
          <h1 className="font-headline text-[30px] md:text-[36px] leading-[42px] font-bold text-light-on-surface">
            Help Centre &amp; Support
          </h1>
          <p className="font-body text-[16px] text-light-on-surface-variant">
            Answers on registration, waitlist offers, cancellations, and venue check-in.
          </p>
        </div>

        {/* FAQ Cards */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md divide-y divide-light-surface-container">
          <div className="p-5 flex flex-col gap-1">
            <h2 className="font-title text-[16px] font-semibold text-light-on-surface">
              How does the waitlist work when a workshop is full?
            </h2>
            <p className="font-body text-[14px] text-light-on-surface-variant">
              Waitlist entries are first-in, first-out. When a confirmed participant cancels, the next person in line receives an email offer with a 24-hour window to confirm.
            </p>
          </div>
          <div className="p-5 flex flex-col gap-1">
            <h2 className="font-title text-[16px] font-semibold text-light-on-surface">
              Where do I find my check-in code?
            </h2>
            <p className="font-body text-[14px] text-light-on-surface-variant">
              Your unique alphanumeric and QR pass appears immediately after registration, in your confirmation email, and anytime under My Registrations.
            </p>
          </div>
          <div className="p-5 flex flex-col gap-1">
            <h2 className="font-title text-[16px] font-semibold text-light-on-surface">
              Can I cancel my registration?
            </h2>
            <p className="font-body text-[14px] text-light-on-surface-variant">
              Yes—you can cancel from My Registrations or the workshop page up until the workshop start time (unless the organizer sets an earlier cut-off).
            </p>
          </div>
          <div className="p-5 flex flex-col gap-1">
            <h2 className="font-title text-[16px] font-semibold text-light-on-surface">
              Why do some campus workshops require verification?
            </h2>
            <p className="font-body text-[14px] text-light-on-surface-variant">
              Workshops marked Campus Only verify your college email affiliation so reserved lab seats remain available to enrolled students.
            </p>
          </div>
        </section>

        {/* Support Request Form (FR-SUP-01) */}
        <form
          id="support-form"
          onSubmit={handleSubmit}
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 md:p-6 flex flex-col gap-4"
        >
          <h2 className="font-headline text-[22px] font-semibold text-light-on-surface">
            Submit a support request
          </h2>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded bg-light-error-container text-light-on-error-container font-body text-[13px]"
            >
              {errorMsg}
            </div>
          )}

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              Related workshop (optional)
            </span>
            <select
              value={selectedWorkshopId}
              onChange={(e) => setSelectedWorkshopId(e.target.value)}
              className="rounded border border-light-outline-variant px-3.5 py-2.5 text-[14px] bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            >
              {workshops
                .filter((w) => w.status === 'Published' || w.status === 'Pending Approval')
                .map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.title} ({w.dateLabel})
                  </option>
                ))}
              <option value="general">General Account Issue</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              Describe the issue
            </span>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tell us what happened..."
              className="rounded border border-light-outline-variant px-3.5 py-2.5 text-[14px] focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="font-label text-[12px] font-semibold text-success">
              {submittedRef ? `Ticket #${submittedRef} submitted` : ''}
            </span>
            <button
              type="submit"
              className="ml-auto px-5 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-[14px] font-semibold"
            >
              Send Support Request
            </button>
          </div>
        </form>

        {tickets.length > 0 && (
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-3">
            <h2 className="font-headline text-[18px] font-semibold text-light-on-surface">
              Your submitted requests
            </h2>
            <div className="divide-y divide-light-surface-container">
              {tickets.map((t) => (
                <div key={t.id} className="py-3 flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[12px] font-semibold text-light-primary">
                        #{t.ref}
                      </span>
                      {t.workshopTitle && (
                        <span className="font-label text-[12px] text-light-on-surface-variant">
                          • {t.workshopTitle}
                        </span>
                      )}
                    </div>
                    <p className="font-body text-[13px] text-light-on-surface mt-0.5">
                      {t.description}
                    </p>
                  </div>
                  <span className="font-label text-[11px] font-semibold px-2 py-0.5 rounded-full bg-success-container text-on-success-container shrink-0">
                    {t.status}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <AppFooter />
    </div>
  );
};
