import React, { useMemo, useState } from 'react';
import { AppFooter, AppHeader, MaterialIcon } from '../components/SharedUI';
import { useEventEase } from '../store/EventEaseContext';
import { Workshop } from '../types/eventEase';
import { getWorkshopMetrics } from '../utils/eventEaseHelpers';

type FilterChip = 'all' | 'Hardware & IoT' | 'Design & UX' | 'AI & Data' | 'available';
type DateFilter = 'this_week' | 'next_week' | 'all';

export const WorkshopDiscoveryScreen: React.FC = () => {
  const { workshops, registrations, currentUser, institutions, navigate } = useEventEase();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterChip>('all');
  const [dateFilter, setDateFilter] = useState<DateFilter>('this_week');
  const [modeFilter, setModeFilter] = useState<'all' | 'In-person' | 'In-person + Stream Link'>('all');
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  const suspendedInstitutionIds = useMemo(
    () => new Set(institutions.filter((i) => i.status === 'Suspended').map((i) => i.id)),
    [institutions]
  );

  const visibleWorkshops = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workshops
      .filter((w) => w.status === 'Published' && !suspendedInstitutionIds.has(w.institutionId))
      .filter((w) => {
        if (dateFilter === 'this_week' && w.weekBucket !== 'this_week') return false;
        if (dateFilter === 'next_week' && w.weekBucket !== 'next_week') return false;
        if (modeFilter !== 'all' && w.mode !== modeFilter) return false;

        const metrics = getWorkshopMetrics(w, registrations);
        if (activeFilter === 'available' && metrics.isFull) return false;
        if (
          activeFilter !== 'all' &&
          activeFilter !== 'available' &&
          w.category !== activeFilter
        ) {
          return false;
        }
        if (q) {
          const hay = `${w.title} ${w.description} ${w.orgName} ${w.venue} ${w.category}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(a.startIso).getTime() - new Date(b.startIso).getTime());
  }, [workshops, registrations, suspendedInstitutionIds, searchQuery, activeFilter, dateFilter, modeFilter]);

  const groupedByDay = useMemo(() => {
    const groups: { day: string; items: Workshop[] }[] = [];
    for (const ws of visibleWorkshops) {
      const existing = groups.find((g) => g.day === ws.dayGroup);
      if (existing) {
        existing.items.push(ws);
      } else {
        groups.push({ day: ws.dayGroup, items: [ws] });
      }
    }
    return groups;
  }, [visibleWorkshops]);

  const clearFilters = () => {
    setSearchQuery('');
    setActiveFilter('all');
    setDateFilter('all');
    setModeFilter('all');
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <AppHeader activeScreen="discovery" />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 py-6 md:py-8 flex flex-col gap-6">
        {/* Search & Filter Hero */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 md:p-6 flex flex-col gap-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="flex flex-col gap-1 max-w-prose">
              <h1 className="font-headline text-[28px] leading-[34px] md:text-[36px] md:leading-[42px] tracking-[-0.5px] font-bold text-light-on-surface text-balance">
                Upcoming campus &amp; city workshops
              </h1>
              <p className="font-body text-[16px] leading-[24px] text-light-on-surface-variant">
                Real-time seat counts, instant confirmation, and one-tap waitlist across participating institutions.
              </p>
            </div>
            <div className="flex items-center gap-2 text-light-on-surface-variant shrink-0">
              <MaterialIcon name="schedule" className="text-[18px] text-light-primary" />
              <span className="font-label text-[12px] font-semibold">
                All times in IST (UTC+5:30)
              </span>
            </div>
          </div>

          {/* Search + Quick Filters */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
            <div className="lg:col-span-5">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[12px] font-semibold text-light-on-surface">
                  Search workshops
                </span>
                <div className="relative flex items-center">
                  <MaterialIcon
                    name="search"
                    className="text-[18px] absolute left-3 text-light-outline pointer-events-none"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by title, topic, or club..."
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-3.5 py-2.5 text-[14px] text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors"
                  />
                </div>
              </label>
            </div>

            <div className="lg:col-span-7 flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', label: 'All Categories' },
                  { id: 'Hardware & IoT', label: 'Hardware & IoT' },
                  { id: 'Design & UX', label: 'Design & UX' },
                  { id: 'AI & Data', label: 'AI & Data' },
                  { id: 'available', label: 'Seats Available' },
                ] as { id: FilterChip; label: string }[]
              ).map((chip) => {
                const selected = activeFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setActiveFilter(chip.id)}
                    className={`px-3.5 py-2 rounded-full font-label text-[12px] font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                      selected
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-outline'
                    }`}
                  >
                    {chip.id === 'available' && (
                      <span
                        className={`w-2 h-2 rounded-full ${
                          selected ? 'bg-white' : 'bg-success'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Agenda Date Strip */}
          <div className="pt-4 border-t border-light-surface-container flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'this_week', label: 'This Week (Dec 4–7)' },
                  { id: 'next_week', label: 'Next Week (Dec 8–14)' },
                  { id: 'all', label: 'All Upcoming' },
                ] as { id: DateFilter; label: string }[]
              ).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDateFilter(d.id)}
                  className={`px-3 py-1.5 rounded font-label text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    dateFilter === d.id
                      ? 'bg-light-surface-variant text-light-primary'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  {d.label}
                </button>
              ))}

              <select
                aria-label="Filter by mode"
                value={modeFilter}
                onChange={(e) => setModeFilter(e.target.value as typeof modeFilter)}
                className="ml-1 rounded border border-light-outline-variant bg-light-surface-container-low px-2.5 py-1.5 font-label text-[12px] font-semibold text-light-on-surface-variant focus:border-light-primary focus:outline-none"
              >
                <option value="all">All Modes</option>
                <option value="In-person">In-person only</option>
                <option value="In-person + Stream Link">Stream link included</option>
              </select>
            </div>

            <span className="font-body text-[12px] text-light-on-surface-variant tabular-nums">
              Showing {visibleWorkshops.length} workshop{visibleWorkshops.length === 1 ? '' : 's'}
            </span>
          </div>
        </section>

        {/* Empty State */}
        {groupedByDay.length === 0 ? (
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-10 text-center flex flex-col items-center gap-3">
            <MaterialIcon name="event_busy" className="text-[36px] text-light-outline" />
            <h2 className="font-headline text-[20px] font-semibold text-light-on-surface">
              No workshops match your filters
            </h2>
            <p className="font-body text-[14px] text-light-on-surface-variant max-w-md">
              Try clearing your search keyword or switching to &ldquo;All Upcoming&rdquo; to see sessions scheduled next week.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-2 px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-[14px] font-semibold hover:bg-light-primary-container transition-colors"
            >
              Clear All Filters
            </button>
          </section>
        ) : (
          groupedByDay.map((group) => (
            <section key={group.day} className="flex flex-col gap-4">
              <div className="flex items-baseline justify-between border-b border-light-outline-variant pb-2">
                <h2 className="font-headline text-[22px] leading-[28px] font-semibold text-light-on-surface">
                  {group.day}
                </h2>
                <span className="font-label text-[12px] font-semibold text-light-on-surface-variant tabular-nums">
                  {group.items.length} session{group.items.length === 1 ? '' : 's'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
                {group.items.map((ws) => {
                  const metrics = getWorkshopMetrics(ws, registrations);
                  const userReg = currentUser
                    ? registrations.find(
                        (r) =>
                          r.workshopId === ws.id &&
                          r.userId === currentUser.id &&
                          !r.isPast &&
                          (r.status === 'Confirmed' ||
                            r.status === 'Attended' ||
                            r.status === 'Offered' ||
                            r.status === 'Waitlisted')
                      )
                    : undefined;

                  const isRegistered =
                    userReg?.status === 'Confirmed' || userReg?.status === 'Attended';
                  const isOffered = userReg?.status === 'Offered';
                  const isWaitlisted = userReg?.status === 'Waitlisted';

                  const seatBadgeStyle = isRegistered
                    ? 'bg-success-container text-on-success-container'
                    : metrics.isFull
                      ? 'bg-light-error-container text-light-on-error-container'
                      : metrics.seatsLeft <= 6
                        ? 'bg-warning-container text-on-warning-container'
                        : 'bg-success-container text-on-success-container';

                  const seatBadgeText = isRegistered
                    ? 'Registered'
                    : isOffered
                      ? 'Seat Offered'
                      : isWaitlisted
                        ? `Waitlisted #${userReg?.waitlistPosition || 1}`
                        : metrics.isFull
                          ? 'Full • Waitlist'
                          : `${metrics.seatsLeft} seats left`;

                  return (
                    <article
                      key={ws.id}
                      className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col justify-between hover:border-light-primary transition-colors"
                    >
                      <div>
                        {ws.coverImage && (
                          <div className="relative h-40 w-full bg-light-surface-container">
                            {!imgErrors[ws.id] ? (
                              <img
                                src={ws.coverImage}
                                alt={ws.title}
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setImgErrors((prev) => ({ ...prev, [ws.id]: true }))
                                }
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full bg-gradient-to-br from-light-surface-variant to-light-surface-container flex items-center justify-center">
                                <MaterialIcon
                                  name="precision_manufacturing"
                                  className="text-[36px] text-light-primary"
                                />
                              </div>
                            )}
                            <span
                              className={`absolute top-3 right-3 font-label text-[12px] font-semibold px-2.5 py-1 rounded-full tabular-nums inline-flex items-center gap-1 ${seatBadgeStyle}`}
                            >
                              {isRegistered && (
                                <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
                              )}
                              {seatBadgeText}
                            </span>
                          </div>
                        )}

                        <div className="p-5 flex flex-col gap-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-label text-[12px] font-semibold text-light-primary truncate">
                              {ws.orgName}
                            </span>
                            {ws.coverImage ? (
                              <span className="font-label text-[12px] font-semibold px-2 py-0.5 rounded-full bg-light-surface-variant text-light-on-surface-variant whitespace-nowrap shrink-0">
                                {ws.eligibility}
                              </span>
                            ) : (
                              <span
                                className={`font-label text-[12px] font-semibold px-2.5 py-0.5 rounded-full tabular-nums whitespace-nowrap shrink-0 ${seatBadgeStyle}`}
                              >
                                {seatBadgeText}
                              </span>
                            )}
                          </div>

                          <h3
                            onClick={() =>
                              navigate({ screen: 'workshop-detail', workshopId: ws.id })
                            }
                            className="font-headline text-[18px] leading-[24px] font-semibold text-light-on-surface text-balance cursor-pointer hover:text-light-primary transition-colors"
                          >
                            {ws.title}
                          </h3>

                          <p className="font-body text-[14px] leading-[21px] text-light-on-surface-variant text-pretty line-clamp-2">
                            {ws.description}
                          </p>

                          <div className="flex flex-col gap-1 pt-1 text-light-on-surface-variant">
                            <div className="flex items-center gap-1.5">
                              <MaterialIcon
                                name="calendar_today"
                                className="text-[16px] text-light-outline shrink-0"
                              />
                              <span className="font-body text-[12px] tabular-nums">
                                {ws.timeLabel}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <MaterialIcon
                                name="location_on"
                                className="text-[16px] text-light-outline shrink-0"
                              />
                              <span className="font-body text-[12px] truncate">
                                {ws.venue} • {ws.venueDetail}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <footer className="px-5 py-3.5 bg-light-surface-container-low/60 border-t border-light-surface-container flex items-center justify-between gap-2">
                        {isRegistered && userReg ? (
                          <>
                            <span className="font-mono text-[12px] text-light-primary tabular-nums">
                              Code: {userReg.checkInCode}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                navigate({ screen: 'workshop-detail', workshopId: ws.id })
                              }
                              className="inline-flex items-center justify-center px-4 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low font-label text-[14px] font-semibold whitespace-nowrap shrink-0 transition-colors"
                            >
                              View Pass
                            </button>
                          </>
                        ) : metrics.isFull ? (
                          <>
                            <span className="font-mono text-[12px] text-light-on-surface-variant tabular-nums">
                              {metrics.seatsUsed}/{ws.capacity} • {metrics.waitlistCount} waiting
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                navigate({ screen: 'workshop-detail', workshopId: ws.id })
                              }
                              className="inline-flex items-center justify-center px-4 py-2 rounded bg-light-secondary text-light-on-secondary hover:bg-light-tertiary font-label text-[14px] font-semibold whitespace-nowrap shrink-0 transition-colors"
                            >
                              {isOffered ? 'Confirm Seat' : isWaitlisted ? 'Waitlisted' : 'Join Waitlist'}
                            </button>
                          </>
                        ) : (
                          <>
                            <span className="font-mono text-[12px] text-light-on-surface-variant tabular-nums">
                              {metrics.seatsUsed}/{ws.capacity} filled
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                navigate({ screen: 'workshop-detail', workshopId: ws.id })
                              }
                              className="inline-flex items-center justify-center px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-[14px] font-semibold whitespace-nowrap shrink-0 transition-colors"
                            >
                              Register
                            </button>
                          </>
                        )}
                      </footer>
                    </article>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </main>

      <AppFooter />
    </div>
  );
};
