'use client';
import {FormEvent, use, useCallback, useEffect, useState} from 'react';
import Link from 'next/link';
import PortalShell from '../../../components/PortalShell';
import {api, post, type InstructorProfile} from '../../../lib/api';
import {avatarSource, nameInitials} from '../../../lib/avatar';
import {LearnerError, LearnerLoading, LearnerEmpty} from '../../../components/LearnerStates';

export default function InstructorProfilePage({params}: {params: Promise<{id: string}>}) {
  const {id} = use(params);
  const [data, setData] = useState<InstructorProfile | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [ratingForms, setRatingForms] = useState<Record<number, {rating: string; comment: string}>>({});
  const [ratingBusy, setRatingBusy] = useState(false);
  const [ratingNotice, setRatingNotice] = useState('');

  const load = useCallback(() => {
    setLoading(true); setError('');
    api<InstructorProfile>(`/instructors/${id}/`)
      .then(setData)
      .catch(err => setError(err instanceof Error ? err.message : 'Could not load this instructor.'))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => { load(); }, [load]);

  async function submitRating(event: FormEvent, sessionId: number) {
    event.preventDefault();
    const form = ratingForms[sessionId] || {rating: '5', comment: ''};
    setRatingBusy(true); setError(''); setRatingNotice('');
    try {
      await post('/mentor-hiring/ratings/', {session: sessionId, rating: Number(form.rating), comment: form.comment});
      setRatingNotice('Thanks — your rating was recorded.');
      load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Your rating could not be saved.'); }
    finally { setRatingBusy(false); }
  }

  const instructor = data?.user;
  const [avatarFailed, setAvatarFailed] = useState(false);
  const avatarSrc = instructor ? avatarSource(instructor.profile_pic) : '';
  const courses = data?.courses || [];
  const mentor = data?.mentor_profile;

  return <PortalShell title={instructor ? `${instructor.full_name}` : 'Instructor profile'} eyebrow="Instructors">
    {loading ? <LearnerLoading label="Loading instructor profile…" /> : error || !data || !instructor ? <LearnerError message={error || 'This instructor profile is not available.'} retry={() => window.location.reload()} /> : <>
      <section className="panel form-panel">
        <div className="profile-head">
          <div className="avatar large">{avatarSrc && !avatarFailed ? <img src={avatarSrc} alt={instructor.full_name} onError={() => setAvatarFailed(true)} style={{width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%'}} /> : nameInitials(instructor.full_name)}</div>
          <div>
            <h2>{instructor.full_name}</h2>
            {instructor.title && <p><b>{instructor.title}</b></p>}
            {instructor.bio && <p>{instructor.bio}</p>}
            {!mentor && instructor.expertise && <><h3>Expertise</h3><p>{instructor.expertise}</p></>}
            {mentor && <div className="mentor-profile-facts">
              <p><b>Session rate:</b> {mentor.hourly_rate} Tk per hour · {mentor.is_available ? 'Available' : 'Not available'}</p>
              <p><b>Expertise:</b> {mentor.topics || mentor.mentor_expertise || instructor.expertise || 'Not listed yet.'}</p>
              <p><b>Education &amp; qualifications:</b> {mentor.qualifications || 'Not listed yet.'}</p>
            </div>}
          </div>
        </div>
      </section>

      <div className="statgrid">
        <div className="stat"><span>Courses taught</span><b>{courses.length}</b><small>Published courses</small></div>
        <div className="stat"><span>Students</span><b>{data.students}</b><small>Across all courses</small></div>
        <div className="stat"><span>Course rating</span><b>{data.average_rating ? Number(data.average_rating).toFixed(1) : '—'}</b><small>{data.reviews} review{data.reviews === 1 ? '' : 's'}</small></div>
        <div className="stat"><span>Mentor sessions done</span><b>{data.sessions_completed}</b><small>Completed sessions</small></div>
      </div>

      {mentor && <section className="panel">
        <div className="panel-head"><h2>Mentor session ratings</h2><span className="tag">{data.mentor_average_rating ? `${Number(data.mentor_average_rating).toFixed(1)} / 5` : 'No ratings yet'}</span></div>
        <p className="muted">{data.mentor_reviews ? `${data.mentor_reviews} rating${data.mentor_reviews === 1 ? '' : 's'} from learners after completed mentor sessions` : 'No learner has rated a mentor session yet.'}</p>
        {(data.mentor_ratings || []).map(item => <div className="activity-row" key={item.id}><i>★</i><span><b>{item.student_name}</b> — {item.rating} / 5<small>{item.topic ? `${item.topic} · ` : ''}{new Date(item.created_at).toLocaleDateString(undefined, {dateStyle: 'medium'})}{item.comment ? ` — “${item.comment}”` : ''}</small></span></div>)}
        {ratingNotice && <p role="status"><b>{ratingNotice}</b></p>}
        {(data.rateable_sessions || []).map(session => { const form = ratingForms[session.id] || {rating: '5', comment: ''}; return <form key={session.id} onSubmit={event => submitRating(event, session.id)}>
          <p><b>Rate your completed session: {session.topic}</b></p>
          <div className="form-grid">
            <div className="field"><label>Rating</label><select value={form.rating} onChange={e => setRatingForms({...ratingForms, [session.id]: {...form, rating: e.target.value}})}><option value="5">5 — Excellent</option><option value="4">4 — Good</option><option value="3">3 — Okay</option><option value="2">2 — Poor</option><option value="1">1 — Very poor</option></select></div>
            <div className="field"><label>Comment (optional)</label><input value={form.comment} onChange={e => setRatingForms({...ratingForms, [session.id]: {...form, comment: e.target.value}})} /></div>
          </div>
          <button className="btn btn-soft" disabled={ratingBusy}>Submit rating</button>
        </form>; })}
      </section>}

      <div className="dashboard-columns">
        <div className="panel">
          <div className="panel-head"><h2>Courses taught</h2></div>
          {courses.map(course => <div className="activity-row" key={course.id}><i>▸</i><span><b>{course.title}</b><small>{course.student_count ?? 0} students · {course.average_rating ? `${Number(course.average_rating).toFixed(1)} / 5` : 'No ratings yet'} · {course.lesson_count ?? 0} lessons</small><Link href={`/courses/${course.id}`} className="text-link">View course →</Link></span></div>)}
          {!courses.length && <LearnerEmpty>This instructor has no published courses yet.</LearnerEmpty>}
        </div>
        <div className="panel">
          <div className="panel-head"><h2>Mentor sessions</h2><Link href="/mentor-hiring">Mentor hiring</Link></div>
          {mentor ? <>
            <p className="muted">{mentor.is_available ? 'Available for sessions' : 'Not available right now'}</p>
            <Link href="/mentor-hiring" className="btn btn-primary">Book a mentor session</Link>
          </> : <p className="muted">This instructor does not offer mentor sessions yet.</p>}
        </div>
      </div>
    </>}
  </PortalShell>;
}
