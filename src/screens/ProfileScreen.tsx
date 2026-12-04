import React, { useEffect, useState } from 'react';
import { AppFooter, AppHeader } from '../components/SharedUI';
import { useEventEase } from '../store/EventEaseContext';

export const ProfileScreen: React.FC = () => {
  const {
    currentUser,
    navigate,
    updateUserProfile,
    requestAccountDeletion,
    signOut,
  } = useEventEase();

  const [name, setName] = useState(currentUser?.name || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [institutionName, setInstitutionName] = useState(currentUser?.institutionName || '');
  const [courseYear, setCourseYear] = useState(currentUser?.courseYear || '');
  const [remindersEnabled, setRemindersEnabled] = useState(
    currentUser?.remindersEnabled ?? true
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedVisible, setSavedVisible] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setName(currentUser.name);
      setPhone(currentUser.phone);
      setInstitutionName(currentUser.institutionName);
      setCourseYear(currentUser.courseYear);
      setRemindersEnabled(currentUser.remindersEnabled);
      setErrorMsg(null);
    }
  }, [currentUser]);

  if (!currentUser) {
    return (
      <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
        <AppHeader activeScreen="profile" />
        <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-16 text-center flex flex-col items-center gap-4">
          <h1 className="font-headline text-[28px] font-bold">Profile &amp; Preferences</h1>
          <p className="font-body text-[15px] text-light-on-surface-variant">
            Sign in to view or update your saved registration details and reminder settings.
          </p>
          <button
            type="button"
            onClick={() => navigate({ screen: 'auth', redirectAfterAuth: { screen: 'profile' } })}
            className="px-5 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-[14px] font-semibold"
          >
            Sign In
          </button>
        </main>
        <AppFooter />
      </div>
    );
  }

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const initials = name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() || '')
      .join('');

    const res = updateUserProfile({
      name: name.trim(),
      initials: initials || currentUser.initials,
      phone: phone.trim(),
      institutionName: institutionName.trim(),
      courseYear: courseYear.trim(),
      remindersEnabled,
    });

    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    setSavedVisible(true);
    setTimeout(() => setSavedVisible(false), 2500);
  };

  const handleToggleReminders = (checked: boolean) => {
    setRemindersEnabled(checked);
    updateUserProfile({ remindersEnabled: checked });
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <AppHeader activeScreen="profile" />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 md:px-6 py-6 pb-20 flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-[22px] font-semibold shrink-0">
              {currentUser.initials}
            </div>
            <div>
              <h1 className="font-headline text-[30px] md:text-[36px] leading-[42px] font-bold text-light-on-surface">
                Profile &amp; Preferences
              </h1>
              <p className="font-body text-[14px] text-light-on-surface-variant">
                Saved details pre-fill every workshop registration form automatically.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={signOut}
            className="self-start sm:self-auto px-3.5 py-1.5 rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low font-label text-[12px] font-semibold whitespace-nowrap"
          >
            Sign Out
          </button>
        </div>

        {/* Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 md:p-6 flex flex-col gap-5"
        >
          <h2 className="font-headline text-[22px] font-semibold text-light-on-surface">
            Personal details
          </h2>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded bg-light-error-container text-light-on-error-container font-body text-[13px]"
            >
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                Full name
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 text-[14px] text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                Email address ({currentUser.verified ? 'verified' : 'unverified'})
              </span>
              <input
                type="email"
                value={currentUser.email}
                disabled
                className="rounded border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 text-[14px] text-light-outline cursor-not-allowed"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                Phone number (optional)
              </span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98450 11223"
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 text-[14px] text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                Institution
              </span>
              <input
                type="text"
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 text-[14px] text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5 md:col-span-2">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                Course &amp; year
              </span>
              <input
                type="text"
                value={courseYear}
                onChange={(e) => setCourseYear(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 text-[14px] text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
            </label>
          </div>

          <div className="pt-4 border-t border-light-surface-container flex items-center justify-between gap-4">
            <span className="font-label text-[12px] font-semibold text-success">
              {savedVisible ? 'Profile updated' : ''}
            </span>
            <button
              type="submit"
              className="ml-auto px-5 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-[14px] font-semibold"
            >
              Save Changes
            </button>
          </div>
        </form>

        {/* Notification Preferences */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 md:p-6 flex flex-col gap-4">
          <h2 className="font-headline text-[22px] font-semibold text-light-on-surface">
            Email reminders
          </h2>
          <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
            <div>
              <p className="font-title text-[14px] font-semibold text-light-on-surface">
                24-hour and 2-hour workshop reminders
              </p>
              <p className="font-body text-[12px] text-light-on-surface-variant">
                Receive email reminders before your confirmed workshops start.
              </p>
            </div>
            <input
              type="checkbox"
              checked={remindersEnabled}
              onChange={(e) => handleToggleReminders(e.target.checked)}
              className="w-5 h-5 rounded text-light-primary focus:ring-light-primary border-light-outline-variant"
            />
          </label>
          <label className="flex items-center justify-between gap-4 py-2 border-t border-light-surface-container cursor-not-allowed">
            <div>
              <p className="font-title text-[14px] font-semibold text-light-on-surface">
                Waitlist seat offers &amp; schedule updates
              </p>
              <p className="font-body text-[12px] text-light-on-surface-variant">
                Transactional alerts when a seat opens or a venue changes (always on).
              </p>
            </div>
            <input
              type="checkbox"
              checked
              disabled
              className="w-5 h-5 rounded text-light-primary border-light-outline-variant opacity-60 cursor-not-allowed"
            />
          </label>
        </section>

        {/* Account Deletion */}
        <section className="bg-light-surface-container-lowest border border-light-error/40 rounded-md p-5 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-title text-[16px] font-semibold text-light-error">
                Delete account
              </h2>
              <p className="font-body text-[12px] text-light-on-surface-variant">
                Cancels upcoming registrations and anonymises personal data within 30 days.
              </p>
            </div>
            {currentUser.deletionRequested ? (
              <button
                type="button"
                disabled
                className="px-4 py-2 rounded border border-light-outline-variant text-light-outline opacity-70 cursor-not-allowed font-label text-[12px] font-semibold shrink-0"
              >
                Deletion Requested
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen((v) => !v)}
                className="px-4 py-2 rounded border border-light-error text-light-error hover:bg-light-error-container/40 font-label text-[12px] font-semibold shrink-0"
              >
                Request Deletion
              </button>
            )}
          </div>

          {confirmDeleteOpen && !currentUser.deletionRequested && (
            <div className="p-4 rounded bg-light-error-container/30 border border-light-error/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="font-body text-[13px] text-light-on-surface">
                This will immediately cancel your upcoming registrations and release your seats to waitlisted participants.
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(false)}
                  className="px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-[12px] font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    requestAccountDeletion();
                    setConfirmDeleteOpen(false);
                  }}
                  className="px-3 py-1.5 rounded bg-light-error text-light-on-error font-label text-[12px] font-semibold"
                >
                  Confirm Deletion
                </button>
              </div>
            </div>
          )}
        </section>
      </main>

      <AppFooter />
    </div>
  );
};
