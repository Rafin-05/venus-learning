'use client';
import VenusLoading from '../../../components/VenusLoading';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import PortalShell from '../../../components/PortalShell';
import SuccessMessage from '../../../components/SuccessMessage';
import { api, list, post } from '../../../lib/api';

type Course = { id: number; title: string; status: string; units?: unknown[]; student_count?: number; submitted_at?: string | null; latest_review?: { decision: string; notes: string } | null };

function reviewLabel(decision: string): string {
  return decision === 'changes_requested' ? 'Changes requested' : decision === 'approved' ? 'Approved' : decision === 'rejected' ? 'Rejected' : 'Submitted';
}

function reviewNote(course: Course): string {
  const review = course.latest_review;
  if (!review) return '';
  return review.notes ? ` \u00b7 ${reviewLabel(review.decision)}: ${review.notes}` : ` \u00b7 ${reviewLabel(review.decision)}`;
}

export default function Courses() {
  const router = useRouter();
  const [courses, setCourses] = useState<Course[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setCourses(list(await api('/courses/?mine=1'))); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to load your courses.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  async function submit(id: number) {
    setBusyId(id); setError('');
    try { await post(`/courses/${id}/submit-review/`, {}); router.push(`/instructor/courses/${id}/review-submitted`); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to submit this course.'); }
    finally { setBusyId(null); }
  }
  async function removeCourse(course: Course) {
    // Any own course can be deleted — draft or published. The backend
    // DELETE /courses/<id>/ (CourseViewSet.destroy, owner-only via
    // require_editor) cascades to units, lessons, quizzes, enrolments,
    // reviews and certificates, so name the course and warn up front.
    const students = course.student_count ?? 0;
    const enrolledWarning = students > 0
      ? ` It has ${students} enrolled learner${students === 1 ? '' : 's'} — deleting also removes their enrolments, progress, reviews and certificates for this course.`
      : '';
    if (!window.confirm(`Delete “${course.title}” and all its units, lessons and quizzes? This cannot be undone.${enrolledWarning}`)) return;
    setBusyId(course.id); setError(''); setMessage('');
    try {
      await api(`/courses/${course.id}/`, { method: 'DELETE' });
      setCourses(rows => rows.filter(row => row.id !== course.id));
      setMessage(`“${course.title}” has been deleted.`);
    }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to delete this course.'); }
    finally { setBusyId(null); }
  }
  return <PortalShell title="My courses" role="Instructor"><div className="panel">
    <div className="panel-head"><div><h2>Course workspace</h2><p className="muted">Draft, structure and submit courses for staff approval.</p></div><Link className="btn btn-primary" href="/instructor/courses/new">+ Create course</Link></div>
    {error && <div className="form-error" role="alert">{error}</div>}
    {message && <SuccessMessage>{message}</SuccessMessage>}
    {loading && <VenusLoading label="Loading your courses…"/>}
    {!loading && courses.length === 0 && <p className="muted">You have not created a course yet.</p>}
    {courses.map(course => <div className="problem-row" key={course.id}><div><h3>{course.title}</h3><small className="muted">{course.status} · {course.units?.length ?? 0} units{course.status === 'pending' && course.submitted_at ? ` · Submitted ${new Date(course.submitted_at).toLocaleDateString()}` : ''}{reviewNote(course)}</small></div><span className="instructor-course-actions"><Link className="btn btn-soft" href={`/instructor/courses/${course.id}`}>Edit curriculum</Link><Link className="btn btn-soft" href={`/learning/${course.id}?preview=1`}>Learner view</Link>{course.status !== 'pending' && course.status !== 'approved' && <button className="btn btn-primary" disabled={busyId === course.id} onClick={() => void submit(course.id)}>{busyId === course.id ? 'Submitting…' : 'Submit for review'}</button>}<button className="btn btn-danger" disabled={busyId === course.id} onClick={() => void removeCourse(course)}>{busyId === course.id ? 'Deleting…' : 'Delete course'}</button></span></div>)}
  </div></PortalShell>;
}
