'use client';
import {FormEvent, useEffect, useState} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
import {Eye, EyeOff, GraduationCap, LockKeyhole, Mail, Presentation, Scale, ShieldCheck} from 'lucide-react';
import {api, post, User} from '../lib/api';

type Role = 'learner' | 'instructor' | 'judge' | 'admin';

const DESTINATION: Record<Role, string> = {
  learner: '/dashboard',
  instructor: '/instructor',
  judge: '/judge',
  admin: '/admin',
};

const ROLE_TABS = [
  {role: 'learner', label: 'Learner', Icon: GraduationCap},
  {role: 'instructor', label: 'Instructor', Icon: Presentation},
  {role: 'judge', label: 'Judge', Icon: Scale},
] as const;

// A return target is only honoured when it is a same-site path, so a
// crafted ?next= link can never send a signed-in user to another site.
export function safeNext(value: string | null): string | null {
  if (!value) return null;
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\') || value.includes('://')) return null;
  return value;
}

export default function RoleLoginForm({role: initialRole = 'learner'}: {role?: Role}) {
  const router = useRouter();
  const [role, setRole] = useState<Role>(initialRole);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [next, setNext] = useState<string | null>(null);

  // Remember where the user was headed (e.g. /courses/5 after tapping
  // Enroll while signed out) so sign-in can take them back there.
  useEffect(() => { setNext(safeNext(new URLSearchParams(window.location.search).get('next'))); }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await post('/auth/login/', {email, password});
      const user = await api<User>('/auth/me/');
      // One sign-in form for everyone: the tabs show the intended portal,
      // but the account itself decides the workspace, so signing in with
      // the "wrong" tab selected still lands in the right place.
      router.push(next || DESTINATION[user.role as Role] || '/dashboard');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  }

  const adminHref = next ? `/login/admin?next=${encodeURIComponent(next)}` : '/login/admin';
  const learnerHref = next ? `/login/learner?next=${encodeURIComponent(next)}` : '/login/learner';

  return (
    <main className="auth-wrap sign-in-wrap">
      <form className="auth sign-in-card" onSubmit={submit}>
        <div className="sign-in-planet" aria-hidden="true"><span /></div>
        <h1>Sign in to Venus Learning</h1>
        <p className="sign-in-subtitle">Continue to your workspace</p>

        {role === 'admin' ? (
          <p className="sign-in-admin-pill"><ShieldCheck size={16} aria-hidden="true" /> Admin portal</p>
        ) : (
          <div className="sign-in-tabs" role="tablist" aria-label="Sign in as">
            {ROLE_TABS.map(({role: tabRole, label, Icon}) => (
              <button
                key={tabRole}
                type="button"
                role="tab"
                aria-selected={role === tabRole}
                className={role === tabRole ? 'active' : ''}
                onClick={() => setRole(tabRole)}
              >
                <Icon size={16} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
        )}

        {error && <p className="form-error" role="alert">{error}</p>}

        <div className="field sign-in-field">
          <label htmlFor="role-login-email">Email</label>
          <div className="sign-in-input">
            <Mail size={18} aria-hidden="true" />
            <input
              id="role-login-email"
              type="email"
              autoComplete="username"
              placeholder="you@example.com"
              required
              value={email}
              onChange={event => setEmail(event.target.value)}
            />
          </div>
        </div>

        <div className="field sign-in-field">
          <label htmlFor="role-login-password">Password</label>
          <div className="sign-in-password-row">
            <div className="sign-in-input">
              <LockKeyhole size={18} aria-hidden="true" />
              <input
                id="role-login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Your password"
                required
                value={password}
                onChange={event => setPassword(event.target.value)}
              />
              <button
                type="button"
                className="sign-in-eye"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword(value => !value)}
              >
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
            <Link className="sign-in-forgot" href="/reset">Forgot password?</Link>
          </div>
        </div>

        <button className="btn btn-primary sign-in-submit" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>

        <p className="sign-in-create">
          Don’t have an account?
          <Link href="/register">Create an account</Link>
        </p>

        {role === 'admin' ? (
          <p className="sign-in-admin"><Link href={learnerHref}>Back to learner sign in</Link></p>
        ) : (
          <p className="sign-in-admin">
            <Link href={adminHref}><LockKeyhole size={14} aria-hidden="true" /> Admin sign in</Link>
          </p>
        )}
      </form>
    </main>
  );
}
