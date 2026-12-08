'use client';

import Link from 'next/link';
import {Award, BookOpen, CheckCircle2, Flame, Star, X} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import PortalShell from '../../components/PortalShell';
import DashboardHero from '../../components/DashboardHero';
import ReportBars from '../../components/ReportBars';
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
  /* Which KPI info popup is open, if any. The detail lines that used to
     sit under the big numbers now live behind these popups instead. */
  const [infoOpen, setInfoOpen] = useState<null | 'inProgress' | 'completed' | 'streak' | 'points'>(null);
  /* Which Learning progress stage is selected in the legend, if any. */
  const [stage, setStage] = useState<null | 'completed' | 'active' | 'notStarted'>(null);
  useEffect(() => {
    if (!infoOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setInfoOpen(null); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [infoOpen]);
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
  const activeProgress = inProgress.filter(x => x.progress_percent > 0).length;
  const notStarted = inProgress.length - activeProgress;
  const averageProgress = enrollments.length ? Math.round(enrollments.reduce((sum, item) => sum + (item.completed_at ? 100 : item.progress_percent), 0) / enrollments.length) : 0;
  const completedShare = enrollments.length ? completed.length * 100 / enrollments.length : 0;
  const activeShare = enrollments.length ? activeProgress * 100 / enrollments.length : 0;
  /* Learning report bars: one bar per enrolled course, height = its real
     progress %. No monthly series exists for learners, so courses — not
     invented months — are the chart's axis. */
  const reportBars = [...enrollments].slice(0, 6).map((item, i) => ({label: `C${i + 1}`, value: item.completed_at ? 100 : item.progress_percent, tone: ['is-violet','is-cyan','is-amber','is-rose','is-emerald'][i % 5]}));
  const reportLegend = [...enrollments].slice(0, 6).map(item => ({label: item.course.title, detail: `${item.completed_at ? 100 : item.progress_percent}% complete`}));
  /* Donut colours: when a legend stage is selected, the other two
     segments dim to 25% opacity and the selected one stays full. */
  const stageColour = (key: 'completed' | 'active' | 'notStarted', full: string, dim: string) => stage && stage !== key ? dim : full;
  const donutBackground = enrollments.length ? `conic-gradient(${stageColour('completed', '#10b981', 'rgba(16,185,129,.25)')} 0 ${completedShare}%, ${stageColour('active', '#f59e0b', 'rgba(245,158,11,.25)')} ${completedShare}% ${completedShare + activeShare}%, ${stageColour('notStarted', '#64748b', 'rgba(100,116,139,.25)')} ${completedShare + activeShare}% 100%)` : '#334155';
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
      <DashboardHero title={user ? `Hello, ${firstNameOf(user.full_name)}!` : 'Hello, learner!'} value={`${averageProgress}%`} valueLabel="average course progress" note={completed.length > 0 ? `You have completed ${completed.length} of ${enrollments.length} enrolled course${enrollments.length === 1 ? '' : 's'} and earned ${certificateCount} certificate${certificateCount === 1 ? '' : 's'}.` : enrollments.length > 0 ? `You are enrolled in ${enrollments.length} course${enrollments.length === 1 ? '' : 's'} — keep going to earn your first certificate.` : 'You have not enrolled in a course yet — explore the catalog to start learning.'} ctaLabel={resume ? 'Resume learning' : 'Explore courses'} ctaHref={resume ? `/learning/${resume.course.id}` : '/courses'} avatar={user ? {src: user.profile_pic, name: user.full_name} : undefined} />
      <div className="portal-kpis">
        <div className="portal-kpi is-cyan"><small>Courses in progress</small><div className="portal-kpi-row"><span className="portal-kpi-icon"><BookOpen aria-hidden="true" size={27}/></span><div className="portal-kpi-value"><b>{inProgress.length}</b>{inProgress.length > 0 && <span className="portal-kpi-spark" aria-hidden="true">{inProgress.slice(0, 6).map(item => <i key={item.id} style={{height: `${Math.max(14, item.progress_percent)}%`}} />)}</span>}</div></div><button type="button" className="portal-kpi-info" aria-label="About courses in progress" aria-haspopup="dialog" onClick={() => setInfoOpen('inProgress')}>i</button></div>
        <div className="portal-kpi is-emerald"><small>Completed courses</small><div className="portal-kpi-row"><span className="portal-kpi-icon"><CheckCircle2 aria-hidden="true" size={27}/></span><div className="portal-kpi-value"><b>{completed.length}</b></div></div><button type="button" className="portal-kpi-info" aria-label="About completed courses" aria-haspopup="dialog" onClick={() => setInfoOpen('completed')}>i</button></div>
        <div className="portal-kpi is-amber"><small>Current streak (days)</small><div className="portal-kpi-row"><span className="portal-kpi-icon"><Flame aria-hidden="true" size={27}/></span><div className="portal-kpi-value"><b>{user?.current_streak ?? 0}</b></div></div><button type="button" className="portal-kpi-info" aria-label="About your current streak" aria-haspopup="dialog" onClick={() => setInfoOpen('streak')}>i</button></div>
        <div className="portal-kpi is-rose"><small>Learning points</small><div className="portal-kpi-row"><span className="portal-kpi-icon"><Star aria-hidden="true" size={27}/></span><div className="portal-kpi-value"><b>{user?.points ?? 0}</b></div></div><button type="button" className="portal-kpi-info" aria-label="About learning points" aria-haspopup="dialog" onClick={() => setInfoOpen('points')}>i</button></div>
      </div>
      {infoOpen && <div className="kpi-info-backdrop" onClick={() => setInfoOpen(null)}>
        <div className="kpi-info-modal" role="dialog" aria-modal="true" aria-label={infoOpen === 'inProgress' ? 'Courses in progress' : infoOpen === 'completed' ? 'Completed courses' : infoOpen === 'streak' ? 'Current streak' : 'Learning points'} onClick={e => e.stopPropagation()}>
          <button type="button" className="kpi-info-close" aria-label="Close" onClick={() => setInfoOpen(null)}><X aria-hidden="true" size={18}/></button>
          {infoOpen === 'inProgress' && <><h3>Courses in progress</h3><p>{enrollments.length} enrolled course{enrollments.length === 1 ? '' : 's'} in total · {completed.length} completed · {inProgress.length} in progress.</p></>}
          {infoOpen === 'completed' && <><h3>Completed courses</h3><p>{certificateCount} certificate{certificateCount === 1 ? '' : 's'} issued.</p><Link href="/certificates" className="text-link">View certificates →</Link></>}
          {infoOpen === 'streak' && <><h3>Current streak</h3><p>Complete a learning activity to keep it going.</p></>}
          {infoOpen === 'points' && <><h3>Learning points</h3><p>From quizzes, contests and coding activities.</p></>}
        </div>
      </div>}
      <div className="dashboard-columns"><div className="panel"><div className="panel-head"><h2>Continue learning</h2><Link href="/my-learning">View all</Link></div>
        {inProgress.length > 0 && <input className="resume-search" type="search" placeholder="Filter your courses by title" aria-label="Filter your courses by title" value={query} onChange={e => setQuery(e.target.value)} />}
        {shown.map((item, index) => <div className={`progress-course space-accent-${(index % 3) + 1}`} key={item.id}><Link className="mini-cover" style={{backgroundImage: `url(${item.course.thumbnail || ['/course-1.png','/course-2.png','/hero-cover.png'][index % 3]})`, display: 'block'}} href={`/learning/${item.course.id}`} aria-label={item.course.title} aria-hidden="true" tabIndex={-1} /><div className="progress-info"><Link href={`/learning/${item.course.id}`} className="progress-title">{item.course.title}</Link><span>{item.course.instructor_name ? `${item.course.instructor_name} · ` : ''}{item.progress_percent}% complete</span><div className="progress" role="progressbar" aria-valuenow={item.progress_percent} aria-valuemin={0} aria-valuemax={100} aria-label={`Progress in ${item.course.title}`}><i style={{width: `${item.progress_percent}%`}}/></div>{examLine(item)}</div></div>)}
        {inProgress.length > 0 && shown.length === 0 && <LearnerEmpty>No courses match “{query}”.</LearnerEmpty>}
        {inProgress.length === 0 && <LearnerEmpty><Link href="/courses" className="text-link">Explore courses to start learning →</Link></LearnerEmpty>}
      </div><div className="panel portal-panel"><div className="panel-head"><div><h2>Learning progress</h2><p className="muted">Your enrolled courses by progress stage.</p></div><Award aria-hidden="true" size={24}/></div><div className="portal-donut-layout portal-donut-stacked"><div className="portal-donut" role="img" aria-label={`${averageProgress}% average course progress`} style={{background: donutBackground}}><div><b>{averageProgress}%</b><small>Average progress</small></div></div><ul className="portal-legend portal-legend-stacked"><li><button type="button" className={`portal-legend-row${stage === 'completed' ? ' is-selected' : ''}`} aria-pressed={stage === 'completed'} onClick={() => setStage(stage === 'completed' ? null : 'completed')}><span className="portal-legend-label"><span className="portal-legend-dot is-emerald"/>Completed</span><b>{completed.length}</b></button></li><li><button type="button" className={`portal-legend-row${stage === 'active' ? ' is-selected' : ''}`} aria-pressed={stage === 'active'} onClick={() => setStage(stage === 'active' ? null : 'active')}><span className="portal-legend-label"><span className="portal-legend-dot is-amber"/>In progress</span><b>{activeProgress}</b></button></li><li><button type="button" className={`portal-legend-row${stage === 'notStarted' ? ' is-selected' : ''}`} aria-pressed={stage === 'notStarted'} onClick={() => setStage(stage === 'notStarted' ? null : 'notStarted')}><span className="portal-legend-label"><span className="portal-legend-dot is-slate"/>Not started</span><b>{notStarted}</b></button></li></ul></div><p className="portal-legend-detail" aria-live="polite">{stage === 'completed' ? `${completed.length} completed course${completed.length === 1 ? '' : 's'}` : stage === 'active' ? `${activeProgress} course${activeProgress === 1 ? '' : 's'} in progress` : stage === 'notStarted' ? `${notStarted} course${notStarted === 1 ? '' : 's'} not started` : `${enrollments.length} enrolled course${enrollments.length === 1 ? '' : 's'} in total — select a stage to see its number.`}</p></div></div>
      {enrollments.length > 0 && <ReportBars title="Learning report" subtitle="Progress in each enrolled course — one bar per course." bars={reportBars} totalLabel="courses enrolled" totalValue={`${enrollments.length}`} legend={reportLegend} footer="Bars are your real progress in each course, in enrolment order. Completed courses reach 100%." />}
      {completed.length > 0 && <div className="panel completed-panel"><div className="panel-head"><h2>Completed</h2><Link href="/certificates">View certificates</Link></div>
        {completed.map((item, index) => <div className="completed-row" key={item.id}><Link className="mini-cover completed-thumb" style={{backgroundImage: `url(${item.course.thumbnail || ['/course-1.png', '/course-2.png', '/hero-cover.png'][index % 3]})`, display: 'block'}} href={`/learning/${item.course.id}`} aria-label={item.course.title} aria-hidden="true" tabIndex={-1} /><div className="progress-info"><Link href={`/learning/${item.course.id}`} className="progress-title">{item.course.title}</Link><span>Completed{item.course.instructor_name ? ` · ${item.course.instructor_name}` : ''}</span></div><Link href="/certificates" className="text-link">View certificate →</Link></div>)}
      </div>}
    </>}
  </PortalShell>;
}
