'use client';

import Link from 'next/link';
import {Flame} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import PortalShell from '../../components/PortalShell';
import {api, list, type Course, type User} from '../../lib/api';
import {LearnerError, LearnerLoading, LearnerEmpty} from '../../components/LearnerStates';

type Enrollment = {id: number; course: Course; progress_percent: number; enrolled_at: string; completed_at?: string | null};
type CertificateStatus = {lessons: {done: number; total: number}; quizzes: {done: number | null; total: number | null; required: boolean}; final: {exists: boolean; title: string | null; passed: boolean | null}; assignments: {done: number; total: number}; eligible: boolean; reasons: string[]};

function firstNameOf(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] || 'learner';
}

export default function Dashboard() {
  const [user, setUser] = useState<User | null>(null);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [certificateCount, setCertificateCount] = useState(0);
  const [examStatus, setExamStatus] = useState<Record<number, CertificateStatus>>({});
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [me, enrolled, certificates] = await Promise.all([api<User>('/auth/me/'), api('/enrollments/'), api('/certificates/')]);
      const listEnrolled: Enrollment[] = list(enrolled);
      setUser(me); setEnrollments(listEnrolled); setCertificateCount(list(certificates).length);
      const rows = listEnrolled.filter(x => !x.completed_at).slice(0, 4);
      const statuses = await Promise.all(rows.map(item => api<CertificateStatus>(`/courses/${item.course.id}/certificate-status/`).catch(() => null)));
      const record: Record<number, CertificateStatus> = {};
      rows.forEach((item, i) => { if (statuses[i]) record[item.course.id] = statuses[i]; });
      setExamStatus(record);
    } catch (e) { setError(e instanceof Error ? e.message : 'Please sign in and try again.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const inProgress = enrollments.filter(x => !x.completed_at);
  const completed = enrollments.filter(x => x.completed_at);
  const resume = [...inProgress].sort((a, b) => b.progress_percent - a.progress_percent || +new Date(b.enrolled_at) - +new Date(a.enrolled_at))[0];
  const shown = inProgress.filter(x => x.course.title.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 4);
  function examLine(item: Enrollment) {
    const status = examStatus[item.course.id];
    if (!status) return null;
    if (status.final.exists && !status.final.passed && status.lessons.total > 0 && status.lessons.done === status.lessons.total) {
      return <span className="exam-line">Final exam pending — {status.final.title}</span>;
    }
    if (status.eligible) {
      return <span className="exam-line ready">Certificate ready — <Link href="/certificates" className="text-link">view your certificates →</Link></span>;
    }
    if (status.lessons.total > 0 && status.lessons.done === status.lessons.total && status.reasons.length > 0) {
      return <span className="exam-line">{status.reasons[0]}</span>;
    }
    return null;
  }
  return <PortalShell className="space-dash" title={user ? `Welcome back, ${firstNameOf(user.full_name)}.` : 'Your learning dashboard'} eyebrow="Your Learning Path">
    {loading ? <LearnerLoading label="Loading your dashboard…"/> : error ? <LearnerError message={error} retry={load}/> : <>
      {resume && <div className="panel resume-hero"><div className="resume-hero-text"><h2>Pick up where you left off</h2><p className="resume-course">{resume.course.title}</p><p className="muted resume-meta">{resume.course.instructor_name ? `${resume.course.instructor_name} · ` : ''}{resume.progress_percent}% complete</p><div className="progress" role="progressbar" aria-valuenow={resume.progress_percent} aria-valuemin={0} aria-valuemax={100} aria-label={`Progress in ${resume.course.title}`}><i style={{width: `${resume.progress_percent}%`}}/></div></div><Link className="btn btn-primary resume-btn" href={`/learning/${resume.course.id}`}>Resume →</Link></div>}
      <div className="statgrid">
        <div className="stat"><span>Courses in progress</span><b>{inProgress.length}</b><small>{enrollments.length} enrolled in total</small></div>
        <div className="stat"><span>Completed courses</span><b>{completed.length}</b><small><Link href="/certificates" className="text-link">{certificateCount} certificate{certificateCount === 1 ? '' : 's'} issued →</Link></small></div>
        <div className="stat streak-stat"><span>Current streak</span><b><Flame aria-hidden="true" size={30} strokeWidth={2.4} />{user?.current_streak ?? 0} day{user?.current_streak === 1 ? '' : 's'}</b><small>Complete a lesson, assignment, quiz, or other learning activity to keep it going.</small></div>
      </div>
      <div className="dashboard-columns"><div className="panel"><div className="panel-head"><h2>Continue learning</h2><Link href="/my-learning">View all</Link></div>
        {inProgress.length > 0 && <input className="resume-search" type="search" placeholder="Filter your courses by title" aria-label="Filter your courses by title" value={query} onChange={e => setQuery(e.target.value)} />}
        {shown.map((item, index) => <div className={`progress-course space-accent-${(index % 3) + 1}`} key={item.id}><Link className="mini-cover" style={{backgroundImage: `url(${item.course.thumbnail || ['/course-1.png','/course-2.png','/hero-cover.png'][index % 3]})`, display: 'block'}} href={`/learning/${item.course.id}`} aria-label={item.course.title} aria-hidden="true" tabIndex={-1} /><div className="progress-info"><Link href={`/learning/${item.course.id}`} className="progress-title">{item.course.title}</Link><span>{item.course.instructor_name ? `${item.course.instructor_name} · ` : ''}{item.progress_percent}% complete</span><div className="progress" role="progressbar" aria-valuenow={item.progress_percent} aria-valuemin={0} aria-valuemax={100} aria-label={`Progress in ${item.course.title}`}><i style={{width: `${item.progress_percent}%`}}/></div>{examLine(item)}</div></div>)}
        {inProgress.length > 0 && shown.length === 0 && <LearnerEmpty>No courses match “{query}”.</LearnerEmpty>}
        {inProgress.length === 0 && <LearnerEmpty><Link href="/courses" className="text-link">Explore courses to start learning →</Link></LearnerEmpty>}
      </div><div className="panel activity"><div className="panel-head"><h2>Account snapshot</h2></div><div className="activity-row"><i>✓</i><span>{enrollments.length} enrollment{enrollments.length === 1 ? '' : 's'}<small>{completed.length} completed</small></span></div><div className="activity-row"><i>✦</i><span>{certificateCount} certificate{certificateCount === 1 ? '' : 's'}<small><Link href="/certificates" className="text-link">View your certificates →</Link></small></span></div><div className="activity-row"><i>↗</i><span><Link href="/profile" className="text-link">Update your profile</Link><small>Keep your learner details current</small></span></div></div></div>
      {completed.length > 0 && <div className="panel completed-panel"><div className="panel-head"><h2>Completed</h2><Link href="/certificates">View certificates</Link></div>
        {completed.map(item => <div className="completed-row" key={item.id}><div className="progress-info"><Link href={`/learning/${item.course.id}`} className="progress-title">{item.course.title}</Link><span>Completed{item.course.instructor_name ? ` · ${item.course.instructor_name}` : ''}</span></div><Link href="/certificates" className="text-link">View certificate →</Link></div>)}
      </div>}
    </>}
  </PortalShell>;
}
