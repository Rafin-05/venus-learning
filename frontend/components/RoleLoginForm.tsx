'use client';
import {FormEvent, useEffect, useState} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
import {api, post, User} from '../lib/api';

type Role = 'learner' | 'instructor' | 'judge' | 'admin';

const LABEL: Record<Role, string> = {learner: 'Learner', instructor: 'Instructor', judge: 'Judge', admin: 'Admin'};

// A return target is only honoured when it is a same-site path, so a
// crafted ?next= link can never send a signed-in user to another site.
export function safeNext(value: string | null): string | null {
  if (!value) return null;
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\') || value.includes('://')) return null;
  return value;
}

export default function RoleLoginForm({role, eyebrow, title, subtitle, destination, otherHref, otherRole}: {
  role: Role;
  eyebrow: string;
  title: string;
  subtitle: string;
  destination: string;
  otherHref: string;
  otherRole: Role;
}) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
      if (user.role !== role) {
        // Wrong portal: sign the account straight back out so it does not
        // stay signed in here, then point at the right portal.
        try { await post('/auth/logout/', {}); } catch { /* Already signed out or unreachable; the error below still applies. */ }
        setError(`This portal is for ${LABEL[role]}s only. That account is a ${user.role}. Please use the ${LABEL[otherRole]} sign-in instead.`);
        return;
      }
      router.push(next || destination);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  }

  const otherHrefWithNext = next ? `${otherHref}?next=${encodeURIComponent(next)}` : otherHref;

  return (
    <main className="auth-wrap">
      <form className="auth" onSubmit={submit}>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p className="muted">{subtitle}</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="field">
          <label htmlFor="role-login-email">Email</label>
          <input id="role-login-email" type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="role-login-password">Password</label>
          <input id="role-login-password" type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} />
        </div>
        <p><Link href="/reset">Forgot password?</Link></p>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p>Not a {LABEL[role].toLowerCase()}? <Link href={otherHrefWithNext}>Sign in as {LABEL[otherRole].toLowerCase()}</Link></p>
        <p>New to Venus Learning? <Link href="/register">Create an account</Link></p>
      </form>
    </main>
  );
}
