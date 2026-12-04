import React, { useState } from 'react';
import { MaterialIcon } from '../components/SharedUI';
import { useEventEase } from '../store/EventEaseContext';
import { WorkshopCategory, WorkshopEligibility } from '../types/eventEase';

export const CreateWorkshopScreen: React.FC = () => {
  const {
    organizations,
    workshops,
    planConfig,
    navigate,
    saveOrPublishWorkshop,
    upgradeOrganizationPlan,
  } = useEventEase();

  const org = organizations[0];
  const publishedCount = workshops.filter(
    (w) => w.orgId === org.id && (w.status === 'Published' || w.status === 'Pending Approval')
  ).length;

  const [title, setTitle] = useState('MQTT Telemetry Pipelines with Raspberry Pi');
  const [category, setCategory] = useState<WorkshopCategory>('Hardware & IoT');
  const [eligibility, setEligibility] = useState<WorkshopEligibility>('Open to All');
  const [description, setDescription] = useState(
    'Hands-on workshop covering lightweight pub/sub messaging, broker setup, and live sensor dashboards.'
  );
  const [startIso, setStartIso] = useState('2026-12-10T16:00');
  const [endIso, setEndIso] = useState('2026-12-10T18:00');
  const [venue, setVenue] = useState('Innovation Lab 3B, Main Academic Block');
  const [capacity, setCapacity] = useState(40);
  const [waitlistOfferHours, setWaitlistOfferHours] = useState(24);
  const [waitlistEnabled, setWaitlistEnabled] = useState(true);
  const [customQuestion, setCustomQuestion] = useState('');
  const [statusLabel, setStatusLabel] = useState<string>('Draft');
  const [savedId, setSavedId] = useState<string | undefined>(undefined);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleAction = (mode: 'draft' | 'publish') => {
    setErrorMsg(null);
    const res = saveOrPublishWorkshop(
      {
        id: savedId,
        title,
        category,
        eligibility,
        description,
        startIso: `${startIso}:00+05:30`,
        endIso: `${endIso}:00+05:30`,
        venue,
        capacity,
        waitlistEnabled,
        waitlistOfferHours,
        customQuestions: customQuestion.trim()
          ? [{ id: 'q_custom_1', label: customQuestion.trim(), required: false }]
          : undefined,
      },
      mode
    );
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    setSavedId(res.workshopId);
    setStatusLabel(mode === 'draft' ? 'Draft Saved' : res.message);
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      {/* Header matching Create_Workshop.html */}
      <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate({ screen: 'organizer-dashboard' })}
            className="inline-flex items-center gap-1.5 text-light-on-surface-variant hover:text-light-primary font-label text-[14px] font-semibold"
          >
            <MaterialIcon name="arrow_back" className="text-[18px]" />
            Back to Dashboard
          </button>

          <div className="flex items-center gap-2">
            <span
              className={`font-label text-[12px] font-semibold px-2.5 py-1 rounded-full ${
                statusLabel === 'Published'
                  ? 'bg-success-container text-on-success-container'
                  : statusLabel === 'Pending Approval'
                    ? 'bg-warning-container text-on-warning-container'
                    : 'bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant'
              }`}
            >
              {statusLabel}
            </span>
            <button
              type="button"
              onClick={() => handleAction('draft')}
              className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-[14px] font-semibold whitespace-nowrap"
            >
              Save Draft
            </button>
            <button
              type="button"
              onClick={() => handleAction('publish')}
              className="px-5 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-[14px] font-semibold whitespace-nowrap"
            >
              Publish Workshop
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 md:px-6 py-6 pb-20 flex flex-col gap-6">
        <div>
          <span className="font-label text-[12px] font-semibold text-light-primary tabular-nums">
            {org.name} • {org.plan === 'premium' ? 'Premium Plan' : `Free Plan (${publishedCount} of ${planConfig.freeMonthlyPublishLimit} published)`}
          </span>
          <h1 className="font-headline text-[32px] md:text-[36px] leading-[42px] font-bold text-light-on-surface">
            Create Workshop
          </h1>
        </div>

        {errorMsg && (
          <div className="p-4 rounded-md bg-light-error-container text-light-on-error-container flex items-center justify-between gap-3">
            <span className="font-body text-[14px]">{errorMsg}</span>
            {errorMsg.includes('Free plan') && org.plan === 'free' && (
              <button
                type="button"
                onClick={() => {
                  upgradeOrganizationPlan(org.id);
                  setErrorMsg(null);
                }}
                className="px-3 py-1.5 rounded bg-light-secondary text-light-on-secondary font-label text-[12px] font-semibold shrink-0"
              >
                Upgrade to Premium
              </button>
            )}
          </div>
        )}

        {/* Core Details */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 md:p-6 flex flex-col gap-4">
          <h2 className="font-headline text-[22px] font-semibold text-light-on-surface">
            Workshop details
          </h2>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              Workshop title
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded border border-light-outline-variant px-3.5 py-2.5 text-[14px] focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
          </label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                Category
              </span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as WorkshopCategory)}
                className="rounded border border-light-outline-variant px-3.5 py-2.5 text-[14px] focus:border-light-primary focus:outline-none"
              >
                <option value="Hardware & IoT">Hardware &amp; IoT</option>
                <option value="AI & Data">AI &amp; Data</option>
                <option value="Design & UX">Design &amp; UX</option>
                <option value="Systems & Cloud">Systems &amp; Cloud</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                Eligibility
              </span>
              <select
                value={eligibility}
                onChange={(e) => setEligibility(e.target.value as WorkshopEligibility)}
                className="rounded border border-light-outline-variant px-3.5 py-2.5 text-[14px] focus:border-light-primary focus:outline-none"
              >
                <option value="Open to All">Open to All Institutions</option>
                <option value="Campus Only">Host Institution Students Only</option>
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              Description
            </span>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="rounded border border-light-outline-variant px-3.5 py-2.5 text-[14px] focus:border-light-primary focus:outline-none"
            />
          </label>
        </section>

        {/* Schedule & Venue */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 md:p-6 flex flex-col gap-4">
          <h2 className="font-headline text-[22px] font-semibold text-light-on-surface">
            Schedule &amp; venue
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                Start date &amp; time (IST)
              </span>
              <input
                type="datetime-local"
                value={startIso}
                onChange={(e) => setStartIso(e.target.value)}
                className="rounded border border-light-outline-variant px-3.5 py-2.5 text-[14px] focus:border-light-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                End date &amp; time (IST)
              </span>
              <input
                type="datetime-local"
                value={endIso}
                onChange={(e) => setEndIso(e.target.value)}
                className="rounded border border-light-outline-variant px-3.5 py-2.5 text-[14px] focus:border-light-primary focus:outline-none"
              />
            </label>
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              Venue / Room
            </span>
            <input
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              className="rounded border border-light-outline-variant px-3.5 py-2.5 text-[14px] focus:border-light-primary focus:outline-none"
            />
          </label>
        </section>

        {/* Capacity & Waitlist */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 md:p-6 flex flex-col gap-4">
          <h2 className="font-headline text-[22px] font-semibold text-light-on-surface">
            Capacity &amp; waitlist
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                Maximum seats ({org.plan === 'premium' ? 'Max 1,000' : `Free tier max: ${planConfig.freeMaxSeatsPerWorkshop}`})
              </span>
              <input
                type="number"
                value={capacity}
                min={1}
                max={1000}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="rounded border border-light-outline-variant px-3.5 py-2.5 text-[14px] tabular-nums focus:border-light-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                Waitlist offer window
              </span>
              <select
                value={waitlistOfferHours}
                onChange={(e) => setWaitlistOfferHours(Number(e.target.value))}
                className="rounded border border-light-outline-variant px-3.5 py-2.5 text-[14px] focus:border-light-primary focus:outline-none"
              >
                <option value={24}>24 hours to confirm</option>
                <option value={12}>12 hours to confirm</option>
                <option value={6}>6 hours to confirm</option>
              </select>
            </label>
          </div>
          <label className="flex items-center gap-3 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={waitlistEnabled}
              onChange={(e) => setWaitlistEnabled(e.target.checked)}
              className="w-5 h-5 rounded text-light-primary focus:ring-light-primary border-light-outline-variant"
            />
            <span className="font-body text-[14px] text-light-on-surface">
              Enable automatic FIFO waitlist when seats fill
            </span>
          </label>
          <label className="flex flex-col gap-1.5 pt-2 border-t border-light-surface-container">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              Optional registration question (P1)
            </span>
            <input
              type="text"
              value={customQuestion}
              onChange={(e) => setCustomQuestion(e.target.value)}
              placeholder="e.g. Which OS are you bringing on your laptop?"
              className="rounded border border-light-outline-variant px-3.5 py-2 text-[14px] focus:border-light-primary focus:outline-none"
            />
          </label>
        </section>
      </main>
    </div>
  );
};
