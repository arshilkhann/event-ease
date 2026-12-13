import React, { useState } from 'react';
import { MaterialIcon } from '../components/SharedUI';
import { useEventEase } from '../store/EventEaseContext';

export const AuthScreen: React.FC = () => {
  const {
    users,
    currentUser,
    navigate,
    signInWithEmail,
    signInAsDemoPersona,
    signUpAccount,
    verifyCurrentUserEmail,
  } = useEventEase();

  const [tab, setTab] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [email, setEmail] = useState('aarav.sharma@campus.edu');
  const [password, setPassword] = useState('EventEase2026');
  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupRole, setSignupRole] = useState<'student' | 'organizer'>('student');
  const [resetEmail, setResetEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [verifySent, setVerifySent] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    const res = await signInWithEmail(email, password);
    setLoading(false);
    if (!res.ok) setErrorMsg(res.message);
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    const res = await signUpAccount({
      name: signupName,
      email: signupEmail,
      password: signupPassword,
      roleIntent: signupRole,
    });
    setLoading(false);
    if (!res.ok) {
      setErrorMsg(res.message);
    } else {
      setVerifySent(true);
    }
  };

  const handleReset = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setResetSent(true);
  };

  return (
    <div className="min-h-screen flex flex-col justify-between p-4 md:p-6 bg-light-surface text-light-on-surface">
      <header className="max-w-md w-full mx-auto pt-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate({ screen: 'discovery' })}
          className="flex items-center gap-2.5"
        >
          <span className="w-8 h-8 rounded bg-light-primary text-light-on-primary flex items-center justify-center">
            <MaterialIcon name="event_available" className="text-[18px]" />
          </span>
          <span className="font-headline text-[18px] font-semibold text-light-on-surface">
            Event Ease
          </span>
        </button>
        <button
          type="button"
          onClick={() => navigate({ screen: 'discovery' })}
          className="text-light-primary hover:underline font-label text-[12px] font-semibold"
        >
          Browse as Guest
        </button>
      </header>

      <main className="max-w-md w-full mx-auto my-6 flex flex-col gap-4">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 md:p-6 flex flex-col gap-5">
          {/* Auth Mode Switcher */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded bg-light-surface-container-low border border-light-outline-variant">
            {(
              [
                { id: 'signin', label: 'Sign In' },
                { id: 'signup', label: 'Create Account' },
                { id: 'reset', label: 'Reset' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setErrorMsg(null);
                }}
                className={`py-2 rounded font-label text-[12px] font-semibold transition-colors ${
                  tab === t.id
                    ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {errorMsg && (
            <div className="p-3 rounded bg-light-error-container text-light-on-error-container text-[13px]">
              {errorMsg}
            </div>
          )}

          {tab === 'signin' && (
            <form onSubmit={handleSignIn} className="flex flex-col gap-4">
              <div>
                <h1 className="font-headline text-[22px] font-semibold text-light-on-surface">
                  Welcome back
                </h1>
                <p className="font-body text-[12px] text-light-on-surface-variant">
                  Sign in to register for workshops or manage your events.
                </p>
              </div>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[12px] font-semibold text-light-on-surface">
                  Email
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="rounded border border-light-outline-variant px-3.5 py-2.5 text-[14px] focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[12px] font-semibold text-light-on-surface">
                  Password
                </span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="rounded border border-light-outline-variant px-3.5 py-2.5 text-[14px] focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </label>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded bg-light-primary text-light-on-primary text-center hover:bg-light-primary-container transition-colors font-label text-[14px] font-semibold disabled:opacity-60"
              >
                {loading ? 'Signing in…' : 'Sign In to Event Ease'}
              </button>
            </form>
          )}

          {tab === 'signup' && (
            <form onSubmit={handleSignUp} className="flex flex-col gap-4">
              <div>
                <h1 className="font-headline text-[22px] font-semibold text-light-on-surface">
                  Create your account
                </h1>
                <p className="font-body text-[12px] text-light-on-surface-variant">
                  We send a 24-hour verification link before your first registration.
                </p>
              </div>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[12px] font-semibold text-light-on-surface">
                  Full name
                </span>
                <input
                  type="text"
                  value={signupName}
                  onChange={(e) => setSignupName(e.target.value)}
                  placeholder="e.g. Aarav Sharma"
                  className="rounded border border-light-outline-variant px-3.5 py-2.5 text-[14px] focus:border-light-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[12px] font-semibold text-light-on-surface">
                  Email
                </span>
                <input
                  type="email"
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  placeholder="you@campus.edu"
                  className="rounded border border-light-outline-variant px-3.5 py-2.5 text-[14px] focus:border-light-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[12px] font-semibold text-light-on-surface">
                  Password (8+ chars, letter + digit)
                </span>
                <input
                  type="password"
                  value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="rounded border border-light-outline-variant px-3.5 py-2.5 text-[14px] focus:border-light-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[12px] font-semibold text-light-on-surface">
                  I am joining as
                </span>
                <select
                  value={signupRole}
                  onChange={(e) => setSignupRole(e.target.value as 'student' | 'organizer')}
                  className="rounded border border-light-outline-variant px-3.5 py-2.5 text-[14px] focus:border-light-primary focus:outline-none"
                >
                  <option value="student">Student / Participant</option>
                  <option value="organizer">Event Organizer (Club / Dept)</option>
                </select>
              </label>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded bg-light-secondary text-light-on-secondary hover:bg-light-tertiary transition-colors font-label text-[14px] font-semibold disabled:opacity-60"
              >
                {loading ? 'Creating account…' : 'Send Verification Email'}
              </button>
              {verifySent && (
                <div className="p-3 rounded bg-success-container text-on-success-container font-body text-[12px] flex items-center justify-between gap-2">
                  <span>Verification link sent! Check your inbox (valid 24 hours).</span>
                  <button
                    type="button"
                    onClick={() => {
                      verifyCurrentUserEmail();
                      // Navigate to the role-appropriate screen
                      if (currentUser?.role === 'organizer') {
                        navigate({ screen: 'organizer-dashboard' });
                      } else {
                        navigate({ screen: 'discovery' });
                      }
                    }}
                    className="underline font-semibold shrink-0"
                  >
                    Simulate Link Click
                  </button>
                </div>
              )}
            </form>
          )}

          {tab === 'reset' && (
            <form onSubmit={handleReset} className="flex flex-col gap-4">
              <div>
                <h1 className="font-headline text-[22px] font-semibold text-light-on-surface">
                  Reset password
                </h1>
                <p className="font-body text-[12px] text-light-on-surface-variant">
                  Enter your email for a single-use 30-minute reset link.
                </p>
              </div>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[12px] font-semibold text-light-on-surface">
                  Email
                </span>
                <input
                  type="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="you@campus.edu"
                  className="rounded border border-light-outline-variant px-3.5 py-2.5 text-[14px] focus:border-light-primary focus:outline-none"
                />
              </label>
              <button
                type="submit"
                className="w-full py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-[14px] font-semibold"
              >
                Send Reset Link
              </button>
              {resetSent && (
                <p className="p-3 rounded bg-light-surface-variant text-light-on-surface font-body text-[12px]">
                  If an account exists for that email, a reset link has been dispatched.
                </p>
              )}
            </form>
          )}
        </div>

        {/* Quick Persona Access for Role Testing */}
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-2">
          <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
            Quick role sign-in (PRD Personas)
          </span>
          <div className="grid grid-cols-2 gap-2">
            {users.slice(0, 6).map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => signInAsDemoPersona(u.id)}
                className="text-left px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-low hover:border-light-primary transition-colors"
              >
                <p className="font-title text-[12px] font-semibold text-light-on-surface truncate">
                  {u.name}
                </p>
                <p className="font-body text-[11px] text-light-primary capitalize">{u.role}</p>
              </button>
            ))}
          </div>
        </div>
      </main>

      <footer className="max-w-md w-full mx-auto pb-4 text-center text-light-on-surface-variant">
        <button
          type="button"
          onClick={() => navigate({ screen: 'help' })}
          className="hover:text-light-primary font-label text-[12px] font-semibold"
        >
          Need help signing in? Visit Help Centre
        </button>
      </footer>
    </div>
  );
};
