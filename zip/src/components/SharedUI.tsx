import React, { useMemo, useState } from 'react';
import { useEventEase } from '../store/EventEaseContext';
import { ScreenId } from '../types/eventEase';
import { downloadQrPassPng, getQrMatrix } from '../utils/eventEaseHelpers';

export const MaterialIcon: React.FC<{
  name: string;
  className?: string;
}> = ({ name, className = 'text-[18px]' }) => (
  <span className={`material-symbols-outlined ${className}`} aria-hidden="true">
    {name}
  </span>
);

export const QrCodeGraphic: React.FC<{ code: string; size?: number }> = ({
  code,
  size = 148,
}) => {
  const normalized = code.trim().toUpperCase() || 'EE-00000';
  const matrix = useMemo(
    () => getQrMatrix(`EVENTEASE:${normalized}`),
    [normalized]
  );

  const quiet = 2;
  const total = matrix.size + quiet * 2;
  const isFinderCell = (r: number, c: number) =>
    (r < 7 && c < 7) ||
    (r < 7 && c >= matrix.size - 7) ||
    (r >= matrix.size - 7 && c < 7);

  const renderFinder = (originR: number, originC: number, key: string) => {
    const x = originC + quiet;
    const y = originR + quiet;
    return (
      <g key={key}>
        <rect x={x} y={y} width={7} height={7} rx={1.45} fill="#005C55" />
        <rect x={x + 1} y={y + 1} width={5} height={5} rx={0.95} fill="#FFFFFF" />
        <rect x={x + 2} y={y + 2} width={3} height={3} rx={0.7} fill="#005C55" />
      </g>
    );
  };

  const modules: React.ReactElement[] = [];
  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (isFinderCell(r, c) || !matrix.isDark(r, c)) continue;
      modules.push(
        <rect
          key={`${r}-${c}`}
          x={c + quiet + 0.07}
          y={r + quiet + 0.07}
          width={0.86}
          height={0.86}
          rx={0.26}
          fill="#181C1C"
        />
      );
    }
  }

  return (
    <div
      className="inline-flex items-center justify-center rounded-md border border-light-outline-variant bg-white p-2.5 shadow-xs"
      style={{ width: size + 22, height: size + 22 }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${total} ${total}`}
        role="img"
        aria-label={`Scannable Event Ease QR pass for ${normalized}`}
        shapeRendering="geometricPrecision"
      >
        <rect x={0} y={0} width={total} height={total} fill="#FFFFFF" />
        {modules}
        {renderFinder(0, 0, 'tl')}
        {renderFinder(0, matrix.size - 7, 'tr')}
        {renderFinder(matrix.size - 7, 0, 'bl')}
      </svg>
    </div>
  );
};

export const AppHeader: React.FC<{ activeScreen: ScreenId }> = ({ activeScreen }) => {
  const {
    currentUser,
    navigate,
    notifications,
    markNotificationsRead,
    users,
    signInAsDemoPersona,
    verifyCurrentUserEmail,
  } = useEventEase();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);

  const userNotifications = currentUser
    ? notifications.filter((n) => n.userId === currentUser.id)
    : [];
  const unreadCount = userNotifications.filter((n) => !n.read).length;

  const navItems: { label: string; screen: ScreenId }[] = [
    { label: 'Browse Workshops', screen: 'discovery' },
    { label: 'My Registrations', screen: 'my-registrations' },
    { label: 'Organizer Studio', screen: 'organizer-dashboard' },
    { label: 'Faculty', screen: 'faculty-approval' },
  ];

  return (
    <>
      <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => navigate({ screen: 'discovery' })}
              className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded whitespace-nowrap shrink-0"
            >
              <span className="w-8 h-8 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
                <MaterialIcon name="event_available" className="text-[18px]" />
              </span>
              <span className="font-headline text-[18px] leading-[24px] tracking-tight font-semibold text-light-on-surface whitespace-nowrap">
                Event Ease
              </span>
            </button>

            <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
              {navItems.map((item) => {
                const isActive =
                  activeScreen === item.screen ||
                  (item.screen === 'discovery' && activeScreen === 'workshop-detail');
                return (
                  <button
                    key={item.screen}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => navigate({ screen: item.screen })}
                    className={`px-3.5 py-2 rounded font-label text-[14px] leading-[20px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-light-surface-variant text-light-primary'
                        : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant whitespace-nowrap shrink-0">
              <span className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
              <span className="font-label text-[12px] font-semibold">Bengaluru Pilot</span>
            </span>

            {currentUser && (
              <div className="relative">
                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setRoleMenuOpen(false);
                    if (!notifOpen) markNotificationsRead();
                  }}
                  className="relative w-9 h-9 rounded-full bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:border-light-outline transition-colors"
                >
                  <MaterialIcon name="notifications" className="text-[18px]" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-light-secondary text-light-on-secondary text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-lg z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-light-surface-container flex items-center justify-between">
                      <span className="font-title text-[14px] font-semibold text-light-on-surface">
                        Notifications
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-light-on-surface-variant hover:text-light-on-surface text-[12px] font-label"
                      >
                        Close
                      </button>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-light-surface-container">
                      {userNotifications.length === 0 ? (
                        <p className="p-4 text-[13px] text-light-on-surface-variant">
                          No new notifications.
                        </p>
                      ) : (
                        userNotifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              if (n.workshopId) {
                                navigate({ screen: 'workshop-detail', workshopId: n.workshopId });
                              }
                            }}
                            className="w-full text-left p-3.5 hover:bg-light-surface-container-low transition-colors flex flex-col gap-0.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-title text-[13px] font-semibold text-light-on-surface">
                                {n.title}
                              </span>
                              <span className="text-[11px] text-light-outline">{n.timestamp}</span>
                            </div>
                            <p className="text-[12px] text-light-on-surface-variant">{n.body}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {currentUser ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setRoleMenuOpen((v) => !v);
                    setNotifOpen(false);
                  }}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-light-surface-container-low border border-light-outline-variant hover:border-light-outline transition-colors whitespace-nowrap shrink-0"
                >
                  <span className="w-6 h-6 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-[11px] font-semibold">
                    {currentUser.initials}
                  </span>
                  <span className="font-label text-[12px] font-semibold text-light-on-surface hidden sm:inline">
                    {currentUser.name}
                  </span>
                  <MaterialIcon name="expand_more" className="text-[16px] text-light-on-surface-variant" />
                </button>

                {roleMenuOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-lg z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-light-surface-container">
                      <p className="font-title text-[14px] font-semibold text-light-on-surface">
                        {currentUser.name}
                      </p>
                      <p className="text-[12px] text-light-on-surface-variant truncate">
                        {currentUser.email}
                      </p>
                      <span className="mt-1 inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full bg-light-surface-variant text-light-primary capitalize">
                        {currentUser.role}
                      </span>
                    </div>
                    <div className="py-1 border-b border-light-surface-container">
                      <button
                        type="button"
                        onClick={() => {
                          setRoleMenuOpen(false);
                          navigate({ screen: 'profile' });
                        }}
                        className="w-full text-left px-4 py-2 text-[13px] font-medium text-light-on-surface hover:bg-light-surface-container-low flex items-center gap-2"
                      >
                        <MaterialIcon name="person" className="text-[16px]" />
                        Profile & Preferences
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRoleMenuOpen(false);
                          navigate({ screen: 'auth' });
                        }}
                        className="w-full text-left px-4 py-2 text-[13px] font-medium text-light-on-surface hover:bg-light-surface-container-low flex items-center gap-2"
                      >
                        <MaterialIcon name="login" className="text-[16px]" />
                        Sign In / Switch Account
                      </button>
                    </div>
                    <div className="px-4 py-2 bg-light-surface-container-low/60">
                      <p className="text-[11px] font-semibold text-light-on-surface-variant mb-1.5">
                        Switch Role Persona
                      </p>
                      <div className="flex flex-col gap-1">
                        {users.slice(0, 6).map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => {
                              setRoleMenuOpen(false);
                              signInAsDemoPersona(u.id);
                            }}
                            className={`w-full text-left px-2.5 py-1.5 rounded text-[12px] flex items-center justify-between ${
                              u.id === currentUser.id
                                ? 'bg-light-surface-variant text-light-primary font-semibold'
                                : 'text-light-on-surface hover:bg-light-surface-container'
                            }`}
                          >
                            <span>{u.name}</span>
                            <span className="text-[11px] text-light-on-surface-variant capitalize">
                              {u.role}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => navigate({ screen: 'auth' })}
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-[13px] font-semibold hover:bg-light-primary-container transition-colors whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}

            <button
              type="button"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden w-9 h-9 rounded border border-light-outline-variant flex items-center justify-center text-light-on-surface"
            >
              <MaterialIcon name={mobileMenuOpen ? 'close' : 'menu'} className="text-[20px]" />
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-light-outline-variant bg-light-surface-container-lowest px-4 py-3 flex flex-col gap-1"
          >
            {navItems.map((item) => (
              <button
                key={item.screen}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate({ screen: item.screen });
                }}
                className={`w-full text-left px-3 py-2.5 rounded font-label text-[14px] font-semibold ${
                  activeScreen === item.screen
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        )}
      </header>

      {currentUser && !currentUser.verified && (
        <div className="bg-warning-container text-on-warning-container border-b border-light-outline-variant">
          <div className="max-w-7xl mx-auto px-4 md:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-medium">
              Email unverified ({currentUser.email}). Verify your email to register for or publish workshops.
            </span>
            <button
              type="button"
              onClick={verifyCurrentUserEmail}
              className="px-3 py-1 rounded bg-light-primary text-light-on-primary text-[12px] font-semibold hover:bg-light-primary-container"
            >
              Verify Email Now
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const AppFooter: React.FC = () => {
  const { navigate } = useEventEase();
  return (
    <footer className="bg-light-surface-container-lowest border-t border-light-outline-variant py-5">
      <div className="max-w-7xl mx-auto px-4 md:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-light-on-surface-variant">
        <span className="font-body text-[12px] leading-[18px]">
          Event Ease • Campus &amp; City Workshop Platform
        </span>
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => navigate({ screen: 'help' })}
            className="hover:text-light-primary transition-colors font-label text-[12px] font-semibold whitespace-nowrap"
          >
            Help Centre
          </button>
          <button
            type="button"
            onClick={() => navigate({ screen: 'admin-console' })}
            className="hover:text-light-primary transition-colors font-label text-[12px] font-semibold whitespace-nowrap"
          >
            Admin Console
          </button>
          <button
            type="button"
            onClick={() => navigate({ screen: 'help', supportWorkshopId: 'general' })}
            className="hover:text-light-primary transition-colors font-label text-[12px] font-semibold whitespace-nowrap"
          >
            Contact Support
          </button>
        </div>
      </div>
    </footer>
  );
};

export const GlobalToast: React.FC = () => {
  const { toastMessage } = useEventEase();
  if (!toastMessage) return null;
  return (
    <div
      role="status"
      className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-md bg-light-inverse-surface text-light-inverse-on-surface flex items-center gap-2.5 shadow-lg"
    >
      <MaterialIcon name="check_circle" className="text-[18px] text-light-inverse-primary" />
      <span className="font-label text-[14px] font-semibold">{toastMessage}</span>
    </div>
  );
};

export const CheckInPassModal: React.FC<{
  title: string;
  code: string;
  holderName: string;
  venue?: string;
  dateLabel?: string;
  onClose: () => void;
}> = ({ title, code, holderName, venue, dateLabel, onClose }) => {
  const { showToast } = useEventEase();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pass-modal-title"
      className="fixed inset-0 z-50 bg-light-scrim/50 flex items-center justify-center p-4"
    >
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md max-w-md w-full overflow-hidden flex flex-col">
        {/* Ticket Header Band */}
        <div className="bg-light-primary text-light-on-primary px-6 py-4 flex items-start justify-between gap-3">
          <div>
            <span className="font-label text-[11px] font-semibold tracking-wider uppercase text-light-on-primary-container">
              Event Ease · Venue Check-in Pass
            </span>
            <h3
              id="pass-modal-title"
              className="font-headline text-[18px] leading-[24px] font-semibold text-light-on-primary mt-0.5"
            >
              {title}
            </h3>
            {(dateLabel || venue) && (
              <p className="font-body text-[12px] text-light-on-primary/85 mt-0.5">
                {[dateLabel, venue].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label="Close pass dialog"
            onClick={onClose}
            className="w-8 h-8 rounded bg-light-primary-container text-light-on-primary flex items-center justify-center hover:opacity-90 shrink-0"
          >
            <MaterialIcon name="close" className="text-[18px]" />
          </button>
        </div>

        {/* QR Pass Body */}
        <div className="p-6 flex flex-col items-center gap-4 text-center bg-light-surface-container-lowest">
          <QrCodeGraphic code={code} size={180} />

          <div className="w-full border-t border-dashed border-light-outline-variant pt-4 flex flex-col items-center gap-1">
            <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
              Check-in Code
            </span>
            <p className="font-mono text-[28px] leading-[34px] font-semibold text-light-primary tabular-nums tracking-wider">
              {code}
            </p>
            <p className="font-body text-[13px] text-light-on-surface mt-1">
              Valid for <span className="font-semibold">{holderName}</span>
            </p>
            <p className="font-body text-[12px] text-light-on-surface-variant">
              Scan this QR code or share the backup code at the venue desk.
            </p>
          </div>

          <div className="w-full flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                downloadQrPassPng(code, title, holderName);
                showToast(`Downloaded QR pass (${code})`);
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container font-label text-[13px] font-semibold whitespace-nowrap"
            >
              <MaterialIcon name="download" className="text-[16px]" />
              Download Pass
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-[13px] font-semibold whitespace-nowrap"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
