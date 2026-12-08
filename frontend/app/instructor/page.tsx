'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Plus, Star, Users, Wallet } from 'lucide-react';
import PortalShell from '../../components/PortalShell';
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

function monthLabel(value: string): string {
  const date = new Date(`${value}-01T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, { month: 'short', year: '2-digit' });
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

function TrendChart({ points }: { points: TrendPoint[] }) {
  const width = 640;
  const height = 240;
  const padding = { top: 24, right: 24, bottom: 42, left: 42 };
  const max = Math.max(1, ...points.map(point => point.enrollments));
  const x = (index: number) => padding.left + (index * (width - padding.left - padding.right)) / Math.max(1, points.length - 1);
  const y = (value: number) => padding.top + (1 - value / max) * (height - padding.top - padding.bottom);
  const line = points.map((point, index) => `${x(index)},${y(point.enrollments)}`).join(' ');
  const area = `${padding.left},${height - padding.bottom} ${line} ${width - padding.right},${height - padding.bottom}`;
  const total = points.reduce((sum, point) => sum + point.enrollments, 0);

  return (
    <div className="instructor-chart-wrap">
      <svg
        className="instructor-trend-chart"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Enrollment trend for the last six months. ${total} enrollments in total.`}
      >
        {[0, 0.5, 1].map(ratio => {
          const gridY = padding.top + ratio * (height - padding.top - padding.bottom);
          const value = Math.round(max * (1 - ratio));
          return (
            <g key={ratio}>
              <line x1={padding.left} x2={width - padding.right} y1={gridY} y2={gridY} className="instructor-chart-grid" />
              <text x={padding.left - 10} y={gridY + 4} textAnchor="end" className="instructor-chart-label">{value}</text>
            </g>
          );
        })}
        <polygon points={area} className="instructor-chart-area" />
        <polyline points={line} className="instructor-chart-line" />
        {points.map((point, index) => (
          <g key={point.month}>
            <circle cx={x(index)} cy={y(point.enrollments)} r="5" className="instructor-chart-point">
              <title>{`${monthLabel(point.month)}: ${point.enrollments} enrollments`}</title>
            </circle>
            <text x={x(index)} y={height - 14} textAnchor="middle" className="instructor-chart-label">
              {monthLabel(point.month)}
            </text>
          </g>
        ))}
      </svg>
      <p className="instructor-chart-legend"><span /> Enrollments</p>
    </div>
  );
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
          <div className="instructor-dashboard-head">
            <div>
              <h2>{name ? `Welcome back, ${name}` : 'Your teaching overview'}</h2>
              <p>Real performance data from your courses and learners.</p>
            </div>
            <Link className="btn btn-primary" href="/instructor/courses/new">
              <Plus size={17} aria-hidden="true" /> Create course
            </Link>
          </div>

          <div className="instructor-kpis">
            <article className="instructor-kpi is-learners">
              <span className="instructor-kpi-icon"><Users size={24} aria-hidden="true" /></span>
              <div><small>Total learners</small><b>{stats.students.toLocaleString()}</b><p>{stats.enrollments.toLocaleString()} course enrollments</p></div>
            </article>
            <article className="instructor-kpi is-wallet">
              <span className="instructor-kpi-icon"><Wallet size={24} aria-hidden="true" /></span>
              <div className="instructor-kpi-copy"><small>Wallet balance</small><b className="instructor-wallet-balance">Tk {wallet.toLocaleString('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b><p>Available balance · <Link href="/finance">Open finance</Link></p></div>
            </article>
            <article className="instructor-kpi is-completion">
              <span className="instructor-kpi-icon"><CheckCircle2 size={24} aria-hidden="true" /></span>
              <div><small>Completion rate</small><b>{stats.completion_rate}%</b><p>{stats.completed_enrollments.toLocaleString()} of {stats.enrollments.toLocaleString()} enrollments completed</p></div>
            </article>
            <article className="instructor-kpi is-rating">
              <span className="instructor-kpi-icon"><Star size={24} aria-hidden="true" /></span>
              <div><small>Average course rating</small><b>{stats.average_rating === null ? '—' : `${stats.average_rating.toFixed(1)} ★`}</b><p>{stats.reviews ? `From ${stats.reviews.toLocaleString()} learner reviews` : 'No learner reviews yet'}</p></div>
            </article>
          </div>

          <div className="instructor-dashboard-grid instructor-dashboard-grid-top">
            <section className="panel instructor-panel">
              <div className="panel-head">
                <div><h2>Enrollments trend</h2><p className="muted">New enrollments in your courses</p></div>
                <span className="instructor-panel-badge">Last 6 months</span>
              </div>
              <TrendChart points={stats.enrollment_trend} />
            </section>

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
