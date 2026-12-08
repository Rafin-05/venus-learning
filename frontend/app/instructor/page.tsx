'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Star, Users, Wallet } from 'lucide-react';
import PortalShell from '../../components/PortalShell';
import DashboardHero from '../../components/DashboardHero';
import ReportBars from '../../components/ReportBars';
import VenusLoading from '../../components/VenusLoading';
import { api, list } from '../../lib/api';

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
type Me = { full_name: string };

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
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api<Dashboard>('/dashboard/'),
      api('/courses/?mine=1'),
      api<Me>('/auth/me/'),
    ])
      .then(([dashboard, courseData, me]) => {
        setStats(dashboard);
        setCourses(list(courseData) as Course[]);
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
  const donut = progressTotal
    ? `conic-gradient(#10b981 0 ${completedPercent}%, #f59e0b ${completedPercent}% ${completedPercent + inProgressPercent}%, #475569 ${completedPercent + inProgressPercent}% 100%)`
    : 'conic-gradient(#475569 0 100%)';
  const wallet = Number(stats?.wallet_balance || 0);

  return (
    <PortalShell title="Instructor dashboard" role="Instructor" eyebrow="Teach with purpose">
      {error && <div className="form-error" role="alert">{error}</div>}
      {loading ? <VenusLoading label="Loading your dashboard…" /> : stats && (
        <div className="instructor-dashboard">
          <DashboardHero title={name ? `Congratulations, ${name}!` : 'Your teaching overview'} value={`Tk ${wallet.toLocaleString('en-BD', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`} valueLabel="wallet balance" note={`${stats.students.toLocaleString()} learners across ${stats.enrollments.toLocaleString()} enrollments · ${stats.completion_rate}% completion rate · ${stats.courses} course${stats.courses === 1 ? '' : 's'}.`} ctaLabel="Open finance" ctaHref="/finance" />

          <div className="instructor-kpis">
            <article className="instructor-kpi is-learners">
              <small>Total learners</small>
              <div className="instructor-kpi-row"><span className="instructor-kpi-icon"><Users size={24} aria-hidden="true" /></span>
              <div className="instructor-kpi-value"><b>{stats.students.toLocaleString()}</b><p>{stats.enrollments.toLocaleString()} course enrollments</p>{stats.course_performance.length > 0 && <span className="portal-kpi-spark" aria-hidden="true">{stats.course_performance.slice(0, 6).map(course => <i key={course.id} style={{height: `${Math.max(14, course.enrollments * 100 / Math.max(1, ...stats.course_performance.map(c => c.enrollments)))}%`}} />)}</span>}</div></div>
            </article>
            <article className="instructor-kpi is-wallet">
              <small>Wallet balance</small>
              <div className="instructor-kpi-row"><span className="instructor-kpi-icon"><Wallet size={24} aria-hidden="true" /></span>
              <div className="instructor-kpi-value"><b className="instructor-wallet-balance">Tk {wallet.toLocaleString('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b><p>Available balance · <Link href="/finance">Open finance</Link></p></div></div>
            </article>
            <article className="instructor-kpi is-completion">
              <small>Completion rate</small>
              <div className="instructor-kpi-row"><span className="instructor-kpi-icon"><CheckCircle2 size={24} aria-hidden="true" /></span>
              <div className="instructor-kpi-value"><b>{stats.completion_rate}%</b><p>{stats.completed_enrollments.toLocaleString()} of {stats.enrollments.toLocaleString()} enrollments completed</p></div></div>
            </article>
            <article className="instructor-kpi is-rating">
              <small>Average course rating</small>
              <div className="instructor-kpi-row"><span className="instructor-kpi-icon"><Star size={24} aria-hidden="true" /></span>
              <div className="instructor-kpi-value"><b>{stats.average_rating === null ? '—' : `${stats.average_rating.toFixed(1)} ★`}</b><p>{stats.reviews ? `From ${stats.reviews.toLocaleString()} learner reviews` : 'No learner reviews yet'}</p></div></div>
            </article>
          </div>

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
                    <li><span className="is-completed" />Completed <b>{progress.completed}</b></li>
                    <li><span className="is-progress" />In progress <b>{progress.in_progress}</b></li>
                    <li><span className="is-not-started" />Not started <b>{progress.not_started}</b></li>
                  </ul>
                </div>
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
