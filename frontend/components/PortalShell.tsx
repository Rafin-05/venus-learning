'use client';
import Link from 'next/link';
import {Fragment, ReactNode, useEffect, useState} from 'react';
import {usePathname, useRouter} from 'next/navigation';
import {Award, BookCheck, BookOpen, ClipboardList, Code2, FileCheck2, Folder, GraduationCap, LayoutDashboard, LifeBuoy, PlusCircle, ShieldCheck, Trophy, TrendingUp, User, Users, Wallet, type LucideIcon} from 'lucide-react';
import {api} from '../lib/api';
import VenusLoading from './VenusLoading';

type Props = {title: string; eyebrow?: string; children: ReactNode; role?: string; className?: string};
type NavLink = {label: string; href: string; icon: LucideIcon};
type NavGroup = {label: string; links: NavLink[]};

const link = (label: string, href: string, icon: LucideIcon): NavLink => ({label, href, icon});

export default function PortalShell({title, eyebrow = 'Your learning space', children, role, className}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [actual, setActual] = useState('');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
  useEffect(() => {
    let active = true;
    api<{role: string}>('/auth/me/').then(user => { if (active) setActual(user.role === 'admin' ? 'Admin' : user.role === 'judge' ? 'Judge' : user.role === 'instructor' ? 'Instructor' : 'Learner'); }).catch(err => { if (active) setError(err.message || 'Please sign in to continue.'); }).finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);
  const learner: NavGroup[] = [
    {label: '', links: [link('Overview', '/dashboard', LayoutDashboard)]},
    {label: 'Learn', links: [link('My learning', '/my-learning', BookOpen), link('Coding problems', '/coding-problems', Code2), link('Contest & Hackathon', '/contests', Trophy), link('Mentor hiring', '/mentor-hiring', Users)]},
    {label: 'Progress', links: [link('Certificates', '/certificates', Award), link('Submissions', '/submissions', FileCheck2), link('Leaderboard', '/leaderboard', TrendingUp)]},
    {label: 'Account', links: [link('Finance', '/finance', Wallet), link('Report an issue', '/report-issue', LifeBuoy), link('Profile settings', '/profile', User)]},
  ];
  const instructor: NavGroup[] = [
    {label: '', links: [link('Overview', '/instructor', LayoutDashboard)]},
    {label: 'Teach', links: [link('My courses', '/instructor/courses', BookOpen), link('Create course', '/instructor/courses/new', PlusCircle), link('Quiz manager', '/instructor/quizzes', ClipboardList), link('Exam monitoring', '/instructor/proctoring', ShieldCheck)]},
    {label: 'Connect', links: [link('My Mentoring', '/mentor-hiring', Users), link('Finance', '/finance', Wallet)]},
    {label: 'Account', links: [link('Report an issue', '/report-issue', LifeBuoy), link('Profile settings', '/profile', User)]},
  ];
  const judge: NavGroup[] = [
    {label: '', links: [link('Overview', '/judge', LayoutDashboard)]},
    {label: 'Judge', links: [link('Course reviews', '/judge/courses', BookCheck), link('Hackathon judging', '/judge/hackathons', Trophy)]},
    {label: 'Account', links: [link('Report an issue', '/report-issue', LifeBuoy), link('Profile settings', '/profile', User)]},
  ];
  const admin: NavGroup[] = [
    {label: '', links: [link('Overview', '/admin', LayoutDashboard)]},
    {label: 'Manage', links: [link('Courses', '/admin/courses', BookOpen), link('Categories', '/admin/categories', Folder), link('Users', '/admin/users', Users), link('Instructors', '/admin/instructors', GraduationCap), link('Quiz manager', '/admin/quizzes', ClipboardList), link('Coding problems', '/admin/problems', Code2), link('Contest & Hackathon', '/admin/contests', Trophy), link('Finance', '/admin/finance', Wallet), link('Issues', '/admin/issues', LifeBuoy)]},
    {label: 'Account', links: [link('Profile settings', '/profile', User)]},
  ];
  const groups = actual === 'Admin' ? admin : actual === 'Judge' ? judge : actual === 'Instructor' ? instructor : learner;
  const activeHref = groups.flatMap(group => group.links.map(item => item.href)).filter(href => pathname === href || pathname.startsWith(`${href}/`)).sort((a, b) => b.length - a.length)[0];
  async function logout() {
    setLoggingOut(true); setError('');
    try { await api('/auth/logout/', {method: 'POST'}); router.push('/login'); router.refresh(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to sign out.'); setLoggingOut(false); }
  }
  if (!ready) return <VenusLoading label="Loading your workspace…" />;
  if (!actual) return <main className="container section"><div className="panel"><h1>Sign in to continue</h1><p className="form-error">{error}</p><Link className="btn btn-primary" href="/login">Sign in</Link></div></main>;
  if (role && role !== actual) return <main className="container section"><div className="panel"><h1>This workspace is not available for your account</h1><p>You are signed in as {actual.toLowerCase()}.</p><Link className="btn btn-primary" href={actual === 'Admin' ? '/admin' : actual === 'Judge' ? '/judge' : actual === 'Instructor' ? '/instructor' : '/dashboard'}>Open my workspace</Link></div></main>;
  return <main className={`portal container${className ? ` ${className}` : ''}`}>
    <aside className="side">
      <div className="side-role">{actual} portal</div>
      {groups.map(group => <Fragment key={group.label || 'overview'}>
        {group.label ? <span className="side-group-label">{group.label}</span> : null}
        {group.links.map(item => {
          const Icon = item.icon;
          return <Link key={item.href} href={item.href} aria-current={item.href === activeHref ? 'page' : undefined} className={item.href === activeHref ? 'active' : undefined}>
            <span className="side-ic" aria-hidden="true"><Icon size={17} /></span><span className="side-label">{item.label}</span>
          </Link>;
        })}
      </Fragment>)}
      <Link href="/" className="side-exit">← Back to Venus</Link>
      <button className="btn btn-soft side-exit" type="button" disabled={loggingOut} onClick={logout}>{loggingOut ? 'Signing out…' : 'Sign out'}</button>
    </aside>
    <section className="portal-main">
      <div className="page-title"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1></div></div>
      {error && <div className="form-error" role="alert">{error}</div>}
      {children}
    </section>
  </main>;
}
