'use client';
import {useCallback, useEffect, useState} from 'react';
import PortalShell from '../../../components/PortalShell';
import VenusLoading from '../../../components/VenusLoading';
import {all, post} from '../../../lib/api';

export default function JudgeCourses() {
  const [courses, setCourses] = useState<any[]>([]);
  const [filter, setFilter] = useState('pending');
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setCourses(await all('/judge/courses/')); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not load courses.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function decide(course: any, action: 'approve' | 'reject' | 'request-changes') {
    const text = (notes[course.id] || '').trim();
    if (action !== 'approve' && !text) { setError('Give the instructor feedback before rejecting or requesting changes.'); return; }
    setBusy(course.id); setError('');
    try { await post(`/courses/${course.id}/${action}/`, {notes: text}); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not record the decision.'); }
    finally { setBusy(null); }
  }

  const visible = courses.filter(course => course.status === filter);
  return <PortalShell title="Course reviews" role="Judge" eyebrow="Judge decisions publish directly">
    <div className="tabs">{['pending', 'approved', 'rejected'].map(status => <button key={status} className={filter === status ? 'active' : ''} onClick={() => setFilter(status)}>{status[0].toUpperCase() + status.slice(1)} ({courses.filter(course => course.status === status).length})</button>)}</div>
    <section className="panel">
      {error && <div className="form-error" role="alert">{error}</div>}
      {loading ? <VenusLoading label="Loading course reviews…"/> : visible.length ? visible.map(course => <div className="problem-row" key={course.id}>
        <div>
          <h3>{course.title}</h3>
          <small className="muted">{course.instructor?.full_name || course.instructor_name || 'Unknown instructor'} · {course.category || 'Uncategorised'}{course.subcategory ? ` / ${course.subcategory}` : ''}<br/>{course.description}</small>
          {course.outcomes?.length ? <small className="muted"><br/>Outcomes: {course.outcomes.join('; ')}</small> : null}
          <br/><small className="muted">{course.is_free === false ? `Paid — ${course.price}` : 'Free'} · {course.lesson_count} lessons · {course.student_count} students{course.submitted_at ? ` · Submitted ${new Date(course.submitted_at).toLocaleDateString()}` : course.status === 'pending' ? ' · Awaiting judge review' : ''}</small>
          {course.latest_review?.notes && <small className="muted"><br/>Latest review note: {course.latest_review.notes}</small>}
        </div>
        <span>
          {filter === 'pending' && <>
            <input type="text" placeholder="Review notes / feedback" value={notes[course.id] || ''} onChange={event => setNotes(old => ({...old, [course.id]: event.target.value}))} style={{width: 220}}/>
            {' '}<button className="btn btn-soft" disabled={busy === course.id} onClick={() => void decide(course, 'request-changes')}>Request changes</button>
            {' '}<button className="btn btn-soft" disabled={busy === course.id} onClick={() => void decide(course, 'reject')}>Reject</button>
            {' '}<button className="btn btn-primary" disabled={busy === course.id} onClick={() => void decide(course, 'approve')}>Approve & publish</button>
          </>}
          {' '}<a className="btn btn-soft" href={`/courses/${course.id}`} target="_blank" rel="noopener noreferrer">Preview</a>
        </span>
      </div>) : <p className="muted">No courses in this state.</p>}
    </section>
  </PortalShell>;
}
