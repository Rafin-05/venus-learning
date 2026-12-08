'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Star, Users, Wallet, X } from 'lucide-react';
import PortalShell from '../../components/PortalShell';
import DashboardHero from '../../components/DashboardHero';
import ReportBars from '../../components/ReportBars';
import VenusLoading from '../../components/VenusLoading';
import { api, list, type User } from '../../lib/api';

type TrendPoint = { month: string; enrollments: number };
type CoursePerformance = {
  id: number;
  title: string;
  enrollments: number;
  completed: number;
  completion_rate: number;
  average_rating: number | null;
  reviews: number;
};
type Activity = {
  type: 'enrollment' | 'rating' | 'quiz';
  learner_name: string;
  course_title: string;
  detail: string;
  created_at: string;
};
type Dashboard = {
  courses: number;
  students: number;
  lessons: number;
  reviews: number;
  enrollments: number;
  completed_enrollments: number;
  completion_rate: number;
  average_rating: number | null;
  wallet_balance: string;
  enrollment_trend: TrendPoint[];
  learner_progress: { completed: number; in_progress: number; not_started: number };
  course_performance: CoursePerformance[];
  recent_activity: Activity[];
};
type Course = {
  id: number;
  title: string;
  category?: string;
  level?: string;
  thumbnail?: string;
  status?: string;
  lesson_count?: number;
  student_count?: number;
  average_rating?: number;
  latest_review?: { decision: string; notes: string } | null;
};
const STATUS_LABEL: Record<string, string> = {
  approved: 'Approved',
  pending: 'Pending review',
  rejected: 'Rejected',
  draft: 'Draft',
};

function imageSource(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:') return url.href;
    if (
      url.protocol === 'http:' &&
      (url.hostname === 'localhost' ||
        url.hostname === '127.0.0.1' ||
        (typeof window !== 'undefined' && url.origin === window.location.origin))
    ) return url.href;
    return fallback;
  } catch {
    return fallback;
  }
}

function monthShort(value: string): string {
  const date = new Date(`${value}-01T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, {month: 'short'});
}

function relativeTime(value: string): string {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? '1d ago' : `${days}d ago`;
}

function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'L';
}

export default function Instructor() {
  const [stats, setStats] = useState<Dashboard | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [name, setName] = useState('');
  /* Which KPI info popup is open, if any — same pattern as the learner dashboard. */
  const [infoOpen, setInfoOpen] = useState<null | 'learners' | 'wallet' | 'completion' | 'rating'>(null);
  /* Which Learner progress stage is selected in the legend, if any. */
  const [stage, setStage] = useState<null | 'completed' | 'inProgress' | 'notStarted'>(null);
  useEffect(() => {
    if (!infoOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setInfoOpen(null); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [infoOpen]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api<Dashboard>('/dashboard/'),
      api('/courses/?mine=1'),
      api<User>('/auth/me/'),
    ])
      .then(([dashboard, courseData, me]) => {
        setStats(dashboard);
        setCourses(list(courseData) as Course[]);
        setUser(me);
        setName(me.full_name.split(/\s+/)[0] || '');
      })
      .catch(err => setError(err instanceof Error ? err.message : 'Unable to load your dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  const performanceById = useMemo(
    () => new Map((stats?.course_performance || []).map(item => [item.id, item])),
    [stats],
  );
  const shownCourses = useMemo(() => {
    const rank = new Map((stats?.course_performance || []).map((item, index) => [item.id, index]));
    return [...courses]
      .sort((a, b) => (rank.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (rank.get(b.id) ?? Number.MAX_SAFE_INTEGER))
      .slice(0, 4);
  }, [courses, stats]);

  const progress = stats?.learner_progress || { completed: 0, in_progress: 0, not_started: 0 };
  const progressTotal = progress.completed + progress.in_progress + progress.not_started;
  const completedPercent = progressTotal ? (progress.completed / progressTotal) * 100 : 0;
  const inProgressPercent = progressTotal ? (progress.in_progress / progressTotal) * 100 : 0;
  /* Donut colours: when a legend stage is selected, the other two
     segments dim to 25% opacity and the selected one stays full. */
  const stageColour = (key: 'completed' | 'inProgress' | 'notStarted', full: string, dim: string) => stage && stage !== key ? dim : full;
  const donut = progressTotal
    ? `conic-gradient(${stageColour('completed', '#10b981', 'rgba(16,185,129,.25)')} 0 ${completedPercent}%, ${stageColour('inProgress', '#f59e0b', 'rgba(245,158,11,.25)')} ${completedPercent}% ${completedPercent + inProgressPercent}%, ${stageColour('notStarted', '#475569', 'rgba(71,85,105,.25)')} ${completedPercent + inProgressPercent}% 100%)`
    : 'conic-gradient(#475569 0 100%)';
  const wallet = Number(stats?.wallet_balance || 0);

  return (
    <PortalShell title="Instructor dashboard" role="Instructor" eyebrow="Teach with purpose">
      {error && <div className="form-error" role="alert">{error}</div>}
      {loading ? <VenusLoading label="Loading your dashboard…" /> : stats && (
        <div className="instructor-dashboard">
          <DashboardHero title={name ? `Hello, ${name}!` : 'Your teaching overview'} value={`Tk ${wallet.toLocaleString('en-BD', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`} valueLabel="wallet balance" note={`${stats.students.toLocaleString()} learners across ${stats.enrollments.toLocaleString()} enrollments · ${stats.completion_rate}% completion rate · ${stats.courses} course${stats.courses === 1 ? '' : 's'}.`} ctaLabel="Open finance" ctaHref="/finance" avatar={user ? {src: user.profile_pic, name: user.full_name} : undefined} />

          <div className="instructor-kpis">
            <article className="instructor-kpi is-learners">
              <small>Total learners</small>
              <div className="instructor-kpi-row"><span className="instructor-kpi-icon"><Users size={24} aria-hidden="true" /></span>
              <div className="instructor-kpi-value"><b>{stats.students.toLocaleString()}</b>{stats.course_performance.length > 0 && <span className="portal-kpi-spark" aria-hidden="true">{stats.course_performance.slice(0, 6).map(course => <i key={course.id} style={{height: `${Math.max(14, course.enrollments * 100 / Math.max(1, ...stats.course_performance.map(c => c.enrollments)))}%`}} />)}</span>}</div></div><button type="button" className="instructor-kpi-info" aria-label="About total learners" aria-haspopup="dialog" onClick={() => setInfoOpen('learners')}>i</button>
            </article>
            <article className="instructor-kpi is-wallet">
              <small>Wallet balance</small>
              <div className="instructor-kpi-row"><span className="instructor-kpi-icon"><Wallet size={24} aria-hidden="true" /></span>
              <div className="instructor-kpi-value"><b className="instructor-wallet-balance">Tk {wallet.toLocaleString('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b></div></div><button type="button" className="instructor-kpi-info" aria-label="About wallet balance" aria-haspopup="dialog" onClick={() => setInfoOpen('wallet')}>i</button>
            </article>
            <article className="instructor-kpi is-completion">
              <small>Completion rate</small>
              <div className="instructor-kpi-row"><span className="instructor-kpi-icon"><CheckCircle2 size={24} aria-hidden="true" /></span>
              <div className="instructor-kpi-value"><b>{stats.completion_rate}%</b></div></div><button type="button" className="instructor-kpi-info" aria-label="About completion rate" aria-haspopup="dialog" onClick={() => setInfoOpen('completion')}>i</button>
            </article>
            <article className="instructor-kpi is-rating">
              <small>Average course rating</small>
              <div className="instructor-kpi-row"><span className="instructor-kpi-icon"><Star size={24} aria-hidden="true" /></span>
              <div className="instructor-kpi-value"><b>{stats.average_rating === null ? '—' : `${stats.average_rating.toFixed(1)} ★`}</b></div></div><button type="button" className="instructor-kpi-info" aria-label="About average course rating" aria-haspopup="dialog" onClick={() => setInfoOpen('rating')}>i</button>
            </article>
          </div>
      {infoOpen && <div className="kpi-info-backdrop" onClick={() => setInfoOpen(null)}>
        <div className="kpi-info-modal" role="dialog" aria-modal="true" aria-label={infoOpen === 'learners' ? 'Total learners' : infoOpen === 'wallet' ? 'Wallet balance' : infoOpen === 'completion' ? 'Completion rate' : 'Average course rating'} onClick={e => e.stopPropagation()}>
          <button type="button" className="kpi-info-close" aria-label="Close" onClick={() => setInfoOpen(null)}><X aria-hidden="true" size={18}/></button>
          {infoOpen === 'learners' && <><h3>Total learners</h3><p>{stats.students.toLocaleString()} learners in total · {stats.enrollments.toLocaleString()} course enrollments.</p></>}
          {infoOpen === 'wallet' && <><h3>Wallet balance</h3><p>Available balance.</p><Link href="/finance" className="text-link">Open finance →</Link></>}
          {infoOpen === 'completion' && <><h3>Completion rate</h3><p>{stats.completed_enrollments.toLocaleString()} of {stats.enrollments.toLocaleString()} enrollments completed.</p></>}
          {infoOpen === 'rating' && <><h3>Average course rating</h3><p>{stats.reviews ? `From ${stats.reviews.toLocaleString()} learner reviews.` : 'No learner reviews yet'}</p></>}
        </div>
      </div>}

          <div className="instructor-dashboard-grid instructor-dashboard-grid-top">
            <ReportBars title="Enrollment report" subtitle="New enrollments in your courses — one bar per month." bars={stats.enrollment_trend.map(point => ({label: monthShort(point.month), value: point.enrollments, tone: 'is-violet'}))} totalLabel="enrollments · last 6 months" totalValue={`${stats.enrollment_trend.reduce((sum, point) => sum + point.enrollments, 0)}`} footer="Real monthly enrolment counts from your courses. Months with no enrollments show an empty bar." />

            <div className="instructor-side-stack">
              <section className="panel instructor-panel">
                <div className="panel-head"><div><h2>Learner progress</h2><p className="muted">Across all your course enrollments</p></div></div>
                <div className="instructor-progress-layout">
                  <div className="instructor-donut" style={{ background: donut }} role="img" aria-label={`${progress.completed} completed, ${progress.in_progress} in progress, and ${progress.not_started} not started`}>
                    <div><b>{progressTotal.toLocaleString()}</b><small>Enrollments</small></div>
                  </div>
                  <ul className="instructor-progress-legend">
                    <li><button type="button" className={`instructor-progress-row${stage === 'completed' ? ' is-selected' : ''}`} aria-pressed={stage === 'completed'} onClick={() => setStage(stage === 'completed' ? null : 'completed')}><span className="instructor-progress-label"><span className="instructor-progress-dot is-completed" />Completed</span><b>{progress.completed}</b></button></li>
                    <li><button type="button" className={`instructor-progress-row${stage === 'inProgress' ? ' is-selected' : ''}`} aria-pressed={stage === 'inProgress'} onClick={() => setStage(stage === 'inProgress' ? null : 'inProgress')}><span className="instructor-progress-label"><span className="instructor-progress-dot is-progress" />In progress</span><b>{progress.in_progress}</b></button></li>
                    <li><button type="button" className={`instructor-progress-row${stage === 'notStarted' ? ' is-selected' : ''}`} aria-pressed={stage === 'notStarted'} onClick={() => setStage(stage === 'notStarted' ? null : 'notStarted')}><span className="instructor-progress-label"><span className="instructor-progress-dot is-not-started" />Not started</span><b>{progress.not_started}</b></button></li>
                  </ul>
                </div>
                <p className="instructor-progress-detail" aria-live="polite">{stage === 'completed' ? `${progress.completed} completed enrollment${progress.completed === 1 ? '' : 's'}` : stage === 'inProgress' ? `${progress.in_progress} enrollment${progress.in_progress === 1 ? '' : 's'} in progress` : stage === 'notStarted' ? `${progress.not_started} enrollment${progress.not_started === 1 ? '' : 's'} not started` : `${progressTotal} enrollments in total — select a stage to see its number.`}</p>
              </section>

              <section className="panel instructor-panel">
                <div className="panel-head"><h2>Recent activity</h2></div>
                {!stats.recent_activity.length ? (
                  <p className="muted">Enrollments, ratings and quiz submissions will appear here.</p>
                ) : (
                  <ul className="instructor-activity">
                    {stats.recent_activity.map((item, index) => (
                      <li key={`${item.type}-${item.created_at}-${index}`}>
                        <span className={`instructor-activity-avatar is-${item.type}`}>{initials(item.learner_name)}</span>
                        <p><b>{item.learner_name}</b> {item.detail} <span>“{item.course_title}”</span></p>
                        <time dateTime={item.created_at}>{relativeTime(item.created_at)}</time>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>

          <div className="instructor-dashboard-grid instructor-dashboard-grid-bottom">
            <section className="panel instructor-panel">
              <div className="panel-head">
                <div><h2>Course performance</h2><p className="muted">Completion rate by created course</p></div>
                <span className="instructor-panel-badge">{stats.courses} courses · {stats.lessons} lessons</span>
              </div>
              {!stats.course_performance.length ? (
                <p className="muted">Create a course to start seeing its performance.</p>
              ) : (
                <div className="instructor-performance">
                  {stats.course_performance.slice(0, 5).map(course => (
                    <div className="instructor-performance-row" key={course.id}>
                      <div><b>{course.title}</b><small>{course.completed} of {course.enrollments} enrollments completed</small></div>
                      <div className="instructor-performance-track" role="progressbar" aria-valuenow={course.completion_rate} aria-valuemin={0} aria-valuemax={100} aria-label={`${course.title} completion rate`}>
                        <i style={{ width: `${Math.min(100, course.completion_rate)}%` }} />
                      </div>
                      <strong>{course.completion_rate}%</strong>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="panel instructor-panel">
              <div className="panel-head">
                <div><h2>Your created courses</h2><p className="muted">Thumbnails, status and learner results</p></div>
                <Link href="/instructor/courses">View all {courses.length} courses <ArrowRight size={15} aria-hidden="true" /></Link>
              </div>
              {!shownCourses.length ? (
                <div className="instructor-empty">
                  <BookOpen size={28} aria-hidden="true" />
                  <p>You have not created a course yet.</p>
                  <Link className="btn btn-primary" href="/instructor/courses/new">Create your first course</Link>
                </div>
              ) : (
                <div className="instructor-course-list">
                  {shownCourses.map((course, index) => {
                    const performance = performanceById.get(course.id);
                    const fallback = ['/course-1.png', '/course-2.png', '/hero-cover.png'][index % 3];
                    return (
                      <article className="instructor-course-row" key={course.id}>
                        <div className="instructor-course-thumb">
                          <img
                            src={imageSource(course.thumbnail, fallback)}
                            alt=""
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = fallback; }}
                          />
                          <span className={`instructor-course-status is-${course.status || 'draft'}`}>
                            {STATUS_LABEL[course.status || 'draft'] || course.status}
                          </span>
                        </div>
                        <div className="instructor-course-copy">
                          <h3>{course.title}</h3>
                          <p>{course.category || 'Course'} · {course.level || 'All levels'} · {course.lesson_count ?? 0} lessons</p>
                          <small>
                            {(course.student_count ?? performance?.enrollments ?? 0).toLocaleString()} learners ·{' '}
                            {course.average_rating ? `★ ${Number(course.average_rating).toFixed(1)}` : 'Not rated yet'}
                            {performance?.reviews ? ` (${performance.reviews} reviews)` : ''} · {performance?.completion_rate ?? 0}% completed
                          </small>
                          {course.latest_review?.notes && <small className="instructor-review-note">{course.latest_review.notes}</small>}
                        </div>
                        <div className="instructor-course-actions">
                          <Link className="btn btn-soft" href={`/instructor/courses/${course.id}`}>Manage</Link>
                          {course.status === 'approved' && <Link className="btn btn-primary" href={`/courses/${course.id}`}>View</Link>}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </PortalShell>
  );
}
