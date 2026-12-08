'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {usePathname,useRouter} from 'next/navigation';
import {api,post,User} from '../lib/api';
import NavSearch from './NavSearch';
import ThemeToggle from './ThemeToggle';

export default function AppNav() {
  const pathname = usePathname(); const router = useRouter();
  const [user,setUser] = useState<User|null>(null); const [ready,setReady] = useState(false);
  const [error,setError] = useState('');
  useEffect(() => {let active = true;api<User>('/auth/me/').then(value => {if(active)setUser(value);}).catch(() => {if(active)setUser(null);}).finally(() => {if(active)setReady(true);});return () => {active=false;};},[pathname]);
  async function logout() {try {await post('/auth/logout/',{});setUser(null);router.push('/');router.refresh();} catch(err) {setError(err instanceof Error ? err.message : 'Could not sign out.');}}
  const workspace = user?.role === 'admin' ? '/admin' : user?.role === 'judge' ? '/judge' : user?.role === 'instructor' ? '/instructor' : '/dashboard';
  const isCurrent = (href:string) => pathname === href || pathname.startsWith(`${href}/`);
  const mentorLink = user?.role === 'instructor'
    ? {href: '/mentor-hiring', label: 'Mentoring'}
    : user?.role === 'learner'
      ? {href: '/mentor-hiring', label: 'Mentor'}
      : {href: '/contests', label: 'Challenges'};
  return <><header className="nav"><div className="navin"><Link href="/" className="brand"><img src="/venus-wordmark.png" alt="Venus Learning"/></Link><NavSearch/><nav className="navlinks" aria-label="Main navigation"><Link href="/courses" aria-current={isCurrent('/courses') ? 'page' : undefined}>Explore</Link><Link href={workspace} aria-current={isCurrent(workspace) ? 'page' : undefined}>My workspace</Link>{ready && <Link href={mentorLink.href} aria-current={isCurrent(mentorLink.href) ? 'page' : undefined}>{mentorLink.label}</Link>}{ready && user && user.role !== 'admin' && user.role !== 'judge' && <Link href="/finance" aria-current={isCurrent('/finance') ? 'page' : undefined}>Finance</Link>}{ready && user ? <><Link href="/profile" aria-current={isCurrent('/profile') ? 'page' : undefined}>{user.full_name || 'Account'}</Link><button className="btn btn-soft keep" onClick={logout}>Sign out</button></> : <Link href="/login" className="btn btn-primary keep">Log in</Link>}<ThemeToggle/></nav></div></header>{error && <p role="alert" className="form-error container">{error}</p>}</>;
}
