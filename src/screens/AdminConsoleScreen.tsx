import React, { useMemo, useState } from 'react';
import { AppFooter, MaterialIcon } from '../components/SharedUI';
import { useEventEase } from '../store/EventEaseContext';
import { PlanConfig } from '../types/eventEase';

type AdminTab = 'metrics' | 'audit' | 'moderation';

export const AdminConsoleScreen: React.FC = () => {
  const {
    institutions,
    workshops,
    registrations,
    organizations,
    auditLogs,
    planConfig,
    navigate,
    onboardInstitution,
    toggleInstitutionStatus,
    toggleInstitutionApprovalSetting,
    adminUnpublishWorkshop,
    updatePlanConfig,
    resetDemoData,
  } = useEventEase();

  const [activeTab, setActiveTab] = useState<AdminTab>('metrics');
  const [auditSearch, setAuditSearch] = useState('');
  const [showOnboardModal, setShowOnboardModal] = useState(false);
  const [instName, setInstName] = useState('');
  const [instCity, setInstCity] = useState('Bengaluru');
  const [instApproval, setInstApproval] = useState(true);
  const [instApprover, setInstApprover] = useState('');
  const [onboardError, setOnboardError] = useState<string | null>(null);

  const [unpublishTargetId, setUnpublishTargetId] = useState<string | null>(null);
  const [unpublishReason, setUnpublishReason] = useState('');

  const [configDraft, setConfigDraft] = useState<PlanConfig>(planConfig);
  const [configSaved, setConfigSaved] = useState(false);

  const activeInstitutionsCount = institutions.filter((i) => i.status === 'Active').length;
  const totalOrganizersCount = institutions.reduce((acc, i) => acc + i.activeOrganizers, 0);

  const liveAttendedCount = useMemo(() => {
    const liveCheckedIn = registrations.filter((r) => !r.isPast && r.status === 'Attended').length;
    return 417 + liveCheckedIn;
  }, [registrations]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter(
      (log) =>
        log.actor.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        log.detail.toLowerCase().includes(q) ||
        log.entity.toLowerCase().includes(q)
    );
  }, [auditLogs, auditSearch]);

  const sortedWorkshopsForModeration = useMemo(() => {
    return [...workshops].sort((a, b) => {
      if (a.flaggedReason && !b.flaggedReason) return -1;
      if (!a.flaggedReason && b.flaggedReason) return 1;
      return 0;
    });
  }, [workshops]);

  const handleOnboardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onboardInstitution(instName, instCity, instApproval, instApprover);
    if (!res.ok) {
      setOnboardError(res.message);
      return;
    }
    setOnboardError(null);
    setInstName('');
    setInstApprover('');
    setShowOnboardModal(false);
  };

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    updatePlanConfig(configDraft);
    setConfigSaved(true);
    setTimeout(() => setConfigSaved(false), 2500);
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      {/* Admin Header matching Admin_Console.html */}
      <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => navigate({ screen: 'discovery' })}
              className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
            >
              <span className="w-8 h-8 rounded bg-light-primary text-light-on-primary flex items-center justify-center">
                <MaterialIcon name="admin_panel_settings" className="text-[18px]" />
              </span>
              <span className="font-headline text-[18px] leading-[24px] font-semibold text-light-on-surface">
                Event Ease Admin
              </span>
            </button>

            <nav aria-label="Admin" className="hidden md:flex items-center gap-1">
              <button
                type="button"
                onClick={() => setActiveTab('metrics')}
                className={`px-3.5 py-2 rounded font-label text-[14px] font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'metrics'
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                }`}
              >
                Platform Metrics
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('audit')}
                className={`px-3.5 py-2 rounded font-label text-[14px] font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'audit'
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                }`}
              >
                Audit Log
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('moderation')}
                className={`px-3.5 py-2 rounded font-label text-[14px] font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'moderation'
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                }`}
              >
                Moderation &amp; Config
              </button>
            </nav>
          </div>

          <button
            type="button"
            onClick={() => navigate({ screen: 'discovery' })}
            className="px-3.5 py-1.5 rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low font-label text-[12px] font-semibold whitespace-nowrap shrink-0"
          >
            Exit Console
          </button>
        </div>

        {/* Mobile Admin Tabs */}
        <div className="md:hidden border-t border-light-surface-container px-4 py-2 flex items-center gap-2 overflow-x-auto">
          {(
            [
              { id: 'metrics', label: 'Platform Metrics' },
              { id: 'audit', label: 'Audit Log' },
              { id: 'moderation', label: 'Moderation & Config' },
            ] as { id: AdminTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 rounded font-label text-[12px] font-semibold whitespace-nowrap ${
                activeTab === t.id
                  ? 'bg-light-surface-variant text-light-primary'
                  : 'text-light-on-surface-variant'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 py-6 pb-20 flex flex-col gap-6">
        {activeTab === 'metrics' && (
          <section className="flex flex-col gap-6">
            <div>
              <span className="font-label text-[12px] font-semibold text-light-primary">
                Internal Operations • Pilot City
              </span>
              <h1 className="font-headline text-[30px] md:text-[36px] leading-[42px] font-bold text-light-on-surface">
                Platform Health &amp; Moderation
              </h1>
            </div>

            {/* North Star & Platform KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-1">
                <span className="font-title text-[14px] font-semibold text-light-on-surface-variant">
                  Confirmed Attendances / Wk
                </span>
                <p className="font-headline text-[26px] leading-[32px] font-semibold text-light-primary tabular-nums">
                  {liveAttendedCount}
                </p>
                <span className="font-body text-[12px] text-success">North Star Metric</span>
              </article>

              <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-1">
                <span className="font-title text-[14px] font-semibold text-light-on-surface-variant">
                  Active Institutions
                </span>
                <p className="font-headline text-[26px] leading-[32px] font-semibold text-light-on-surface tabular-nums">
                  {activeInstitutionsCount}
                </p>
                <span className="font-body text-[12px] text-light-on-surface-variant tabular-nums">
                  {totalOrganizersCount} active organizers
                </span>
              </article>

              <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-1">
                <span className="font-title text-[14px] font-semibold text-light-on-surface-variant">
                  Overbooking Incidents
                </span>
                <p className="font-headline text-[26px] leading-[32px] font-semibold text-success tabular-nums">
                  0
                </p>
                <span className="font-body text-[12px] text-light-on-surface-variant">
                  Guardrail: Zero
                </span>
              </article>

              <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-1">
                <span className="font-title text-[14px] font-semibold text-light-on-surface-variant">
                  Email Delivery Rate
                </span>
                <p className="font-headline text-[26px] leading-[32px] font-semibold text-light-on-surface tabular-nums">
                  99.4%
                </p>
                <span className="font-body text-[12px] text-light-on-surface-variant">
                  Target &gt; 98%
                </span>
              </article>
            </div>

            {/* Institution & Organizer Moderation Table */}
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
              <div className="p-5 border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-headline text-[22px] font-semibold text-light-on-surface">
                  Onboarded institutions
                </h2>
                <button
                  type="button"
                  onClick={() => setShowOnboardModal(true)}
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-[12px] font-semibold transition-colors"
                >
                  Onboard Institution
                </button>
              </div>
              <div className="w-full overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th
                        scope="col"
                        className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant"
                      >
                        Institution
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant"
                      >
                        Faculty Approval
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant"
                      >
                        Status
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-3 text-right font-label text-[12px] font-semibold text-light-on-surface-variant"
                      >
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-surface-container">
                    {institutions.map((inst) => (
                      <tr key={inst.id} className="hover:bg-light-surface-container-low/50">
                        <td className="px-4 py-3.5">
                          <p className="font-title text-[14px] font-semibold text-light-on-surface">
                            {inst.name}
                          </p>
                          <p className="font-body text-[12px] text-light-on-surface-variant">
                            {inst.city} • {inst.activeOrganizers} organizers
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => toggleInstitutionApprovalSetting(inst.id)}
                            className="inline-flex items-center gap-1.5 font-body text-[13px] text-light-on-surface hover:text-light-primary"
                            title="Toggle faculty approval requirement"
                          >
                            <span>
                              {inst.facultyApprovalRequired
                                ? `Enabled (${inst.facultyApproverName})`
                                : 'Off'}
                            </span>
                            <MaterialIcon
                              name="sync"
                              className="text-[14px] text-light-on-surface-variant"
                            />
                          </button>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`font-label text-[12px] font-semibold px-2.5 py-0.5 rounded-full ${
                              inst.status === 'Active'
                                ? 'bg-success-container text-on-success-container'
                                : 'bg-light-error-container text-light-on-error-container'
                            }`}
                          >
                            {inst.status}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => toggleInstitutionStatus(inst.id)}
                            className={`font-label text-[12px] font-semibold hover:underline ${
                              inst.status === 'Active' ? 'text-light-error' : 'text-light-primary'
                            }`}
                          >
                            {inst.status === 'Active' ? 'Suspend' : 'Reactivate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {activeTab === 'audit' && (
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="p-5 border-b border-light-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="font-headline text-[22px] font-semibold text-light-on-surface">
                  Immutable Audit Log (UTC)
                </h1>
                <p className="font-body text-[13px] text-light-on-surface-variant">
                  Append-only operational trail across approvals, CSV exports, capacity changes, and moderation.
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <MaterialIcon
                  name="search"
                  className="text-[18px] text-light-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <input
                  type="search"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Filter by actor or action..."
                  className="w-full pl-9 pr-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-[13px] focus:border-light-primary focus:outline-none"
                />
              </div>
            </div>
            <div className="w-full overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th
                      scope="col"
                      className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant"
                    >
                      Timestamp (UTC)
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant"
                    >
                      Actor
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant"
                    >
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-surface-container">
                  {filteredAuditLogs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={3}
                        className="px-4 py-8 text-center font-body text-[14px] text-light-on-surface-variant"
                      >
                        No audit records match "{auditSearch}".
                      </td>
                    </tr>
                  ) : (
                    filteredAuditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-light-surface-container-low/50">
                        <td className="px-4 py-3 font-mono text-[12px] text-light-on-surface-variant tabular-nums whitespace-nowrap">
                          {log.timestampUtc}
                        </td>
                        <td className="px-4 py-3 font-body text-[14px] text-light-on-surface whitespace-nowrap">
                          {log.actor}
                        </td>
                        <td className="px-4 py-3 font-body text-[14px] text-light-on-surface">
                          <span>{log.detail || log.action}</span>
                          {log.reason && (
                            <span className="ml-2 text-[12px] text-light-on-surface-variant">
                              — Reason: {log.reason}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'moderation' && (
          <section className="flex flex-col gap-6">
            {/* Workshop Content Moderation */}
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
              <div className="p-5 border-b border-light-outline-variant flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-headline text-[22px] font-semibold text-light-on-surface">
                    Workshop Moderation Queue
                  </h2>
                  <p className="font-body text-[13px] text-light-on-surface-variant">
                    Review flagged workshops or unpublish listings that violate campus guidelines.
                  </p>
                </div>
                <span className="font-label text-[12px] font-semibold px-2.5 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant">
                  {organizations.length} Active Orgs
                </span>
              </div>

              <div className="w-full overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant">
                        Workshop
                      </th>
                      <th className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant">
                        Organizer
                      </th>
                      <th className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant">
                        Status
                      </th>
                      <th className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant text-right">
                        Moderation Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-surface-container">
                    {sortedWorkshopsForModeration.map((ws) => (
                      <tr key={ws.id} className="hover:bg-light-surface-container-low/50">
                        <td className="px-4 py-3.5">
                          <p className="font-title text-[14px] font-semibold text-light-on-surface">
                            {ws.title}
                          </p>
                          {ws.flaggedReason && (
                            <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded bg-warning-container text-on-warning-container font-label text-[11px] font-semibold">
                              Flagged: {ws.flaggedReason}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 font-body text-[13px] text-light-on-surface-variant">
                          {ws.orgName}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`font-label text-[12px] font-semibold px-2.5 py-0.5 rounded-full ${
                              ws.status === 'Published'
                                ? 'bg-success-container text-on-success-container'
                                : ws.status === 'Cancelled'
                                  ? 'bg-light-error-container text-light-on-error-container'
                                  : 'bg-light-surface-container text-light-on-surface-variant'
                            }`}
                          >
                            {ws.status}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          {ws.status !== 'Cancelled' ? (
                            unpublishTargetId === ws.id ? (
                              <div className="inline-flex items-center gap-2">
                                <input
                                  type="text"
                                  value={unpublishReason}
                                  onChange={(e) => setUnpublishReason(e.target.value)}
                                  placeholder="Moderation reason..."
                                  className="px-2.5 py-1 rounded border border-light-outline-variant text-[12px] w-44 focus:border-light-primary focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    adminUnpublishWorkshop(
                                      ws.id,
                                      unpublishReason.trim() || 'Policy violation'
                                    );
                                    setUnpublishTargetId(null);
                                    setUnpublishReason('');
                                  }}
                                  className="px-3 py-1 rounded bg-light-error text-light-on-error font-label text-[12px] font-semibold"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setUnpublishTargetId(null);
                                    setUnpublishReason('');
                                  }}
                                  className="px-2 py-1 rounded border border-light-outline-variant font-label text-[12px]"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setUnpublishTargetId(ws.id)}
                                className="font-label text-[12px] font-semibold text-light-error hover:underline"
                              >
                                Remove Listing
                              </button>
                            )
                          ) : (
                            <span className="font-body text-[12px] text-light-outline">
                              Removed
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Global Plan Limits & Demo State Reset */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <form
                onSubmit={handleSaveConfig}
                className="lg:col-span-2 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4"
              >
                <div>
                  <h2 className="font-headline text-[20px] font-semibold text-light-on-surface">
                    Free Tier &amp; Waitlist Defaults
                  </h2>
                  <p className="font-body text-[13px] text-light-on-surface-variant">
                    Configure platform-wide freemium guardrails enforced in Organizer Studio.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-[12px] font-semibold text-light-on-surface">
                      Free Monthly Publish Limit
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={configDraft.freeMonthlyPublishLimit}
                      onChange={(e) =>
                        setConfigDraft((prev) => ({
                          ...prev,
                          freeMonthlyPublishLimit: Number(e.target.value) || 1,
                        }))
                      }
                      className="rounded border border-light-outline-variant px-3.5 py-2 text-[14px] tabular-nums focus:border-light-primary focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-[12px] font-semibold text-light-on-surface">
                      Free Max Seats / Workshop
                    </span>
                    <input
                      type="number"
                      min={10}
                      max={500}
                      value={configDraft.freeMaxSeatsPerWorkshop}
                      onChange={(e) =>
                        setConfigDraft((prev) => ({
                          ...prev,
                          freeMaxSeatsPerWorkshop: Number(e.target.value) || 10,
                        }))
                      }
                      className="rounded border border-light-outline-variant px-3.5 py-2 text-[14px] tabular-nums focus:border-light-primary focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-[12px] font-semibold text-light-on-surface">
                      Free Max Team Members
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={configDraft.freeMaxTeamMembers}
                      onChange={(e) =>
                        setConfigDraft((prev) => ({
                          ...prev,
                          freeMaxTeamMembers: Number(e.target.value) || 1,
                        }))
                      }
                      className="rounded border border-light-outline-variant px-3.5 py-2 text-[14px] tabular-nums focus:border-light-primary focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-[12px] font-semibold text-light-on-surface">
                      Default Waitlist Offer Window (hrs)
                    </span>
                    <input
                      type="number"
                      min={2}
                      max={72}
                      value={configDraft.defaultOfferWindowHours}
                      onChange={(e) =>
                        setConfigDraft((prev) => ({
                          ...prev,
                          defaultOfferWindowHours: Number(e.target.value) || 24,
                        }))
                      }
                      className="rounded border border-light-outline-variant px-3.5 py-2 text-[14px] tabular-nums focus:border-light-primary focus:outline-none"
                    />
                  </label>
                </div>

                <div className="pt-3 border-t border-light-surface-container flex items-center justify-between gap-3">
                  <span className="font-label text-[12px] font-semibold text-success">
                    {configSaved ? 'Platform configuration saved' : ''}
                  </span>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-[13px] font-semibold"
                  >
                    Save Plan Limits
                  </button>
                </div>
              </form>

              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col justify-between gap-4">
                <div className="flex flex-col gap-2">
                  <h2 className="font-headline text-[20px] font-semibold text-light-on-surface">
                    Pilot Sandbox Controls
                  </h2>
                  <p className="font-body text-[13px] text-light-on-surface-variant">
                    Restore all workshops, registrations, waitlists, approvals, and audit records back to the initial Bengaluru pilot snapshot.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={resetDemoData}
                  className="w-full px-4 py-2.5 rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low font-label text-[13px] font-semibold"
                >
                  Reset Pilot Snapshot
                </button>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Onboard Institution Modal */}
      {showOnboardModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="onboard-inst-title"
          className="fixed inset-0 z-50 bg-light-scrim/50 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleOnboardSubmit}
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md max-w-md w-full p-6 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <h3
                id="onboard-inst-title"
                className="font-headline text-[20px] font-semibold text-light-on-surface"
              >
                Onboard Institution
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowOnboardModal(false)}
                className="w-8 h-8 rounded border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant"
              >
                <MaterialIcon name="close" className="text-[18px]" />
              </button>
            </div>

            {onboardError && (
              <p className="p-2.5 rounded bg-light-error-container text-light-on-error-container text-[13px]">
                {onboardError}
              </p>
            )}

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                Institution Name
              </span>
              <input
                type="text"
                required
                value={instName}
                onChange={(e) => setInstName(e.target.value)}
                placeholder="e.g. Sahyadri College of Engineering"
                className="rounded border border-light-outline-variant px-3.5 py-2 text-[14px] focus:border-light-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                City
              </span>
              <input
                type="text"
                required
                value={instCity}
                onChange={(e) => setInstCity(e.target.value)}
                className="rounded border border-light-outline-variant px-3.5 py-2 text-[14px] focus:border-light-primary focus:outline-none"
              />
            </label>

            <label className="flex items-center justify-between gap-3 py-1 cursor-pointer">
              <span className="font-body text-[14px] text-light-on-surface">
                Require Faculty Approval before publish
              </span>
              <input
                type="checkbox"
                checked={instApproval}
                onChange={(e) => setInstApproval(e.target.checked)}
                className="w-4 h-4 rounded text-light-primary border-light-outline-variant"
              />
            </label>

            {instApproval && (
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[12px] font-semibold text-light-on-surface">
                  Faculty Coordinator Name
                </span>
                <input
                  type="text"
                  value={instApprover}
                  onChange={(e) => setInstApprover(e.target.value)}
                  placeholder="e.g. Prof. Kavita Menon"
                  className="rounded border border-light-outline-variant px-3.5 py-2 text-[14px] focus:border-light-primary focus:outline-none"
                />
              </label>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowOnboardModal(false)}
                className="px-4 py-2 rounded border border-light-outline-variant font-label text-[13px] font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-[13px] font-semibold"
              >
                Add Institution
              </button>
            </div>
          </form>
        </div>
      )}

      <AppFooter />
    </div>
  );
};
