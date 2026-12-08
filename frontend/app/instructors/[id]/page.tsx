'use client';
import {use, useEffect, useState} from 'react';
import Link from 'next/link';
import PortalShell from '../../../components/PortalShell';
import {api, type InstructorProfile} from '../../../lib/api';
import {avatarSource, nameInitials} from '../../../lib/avatar';
import {LearnerError, LearnerLoading, LearnerEmpty} from '../../../components/LearnerStates';

export default function InstructorProfilePage({params}: {params: Promise<{id: string}>}) {
  const {id} = use(params);
  const [data, setData] = useState<InstructorProfile | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<InstructorProfile>(`/instructors/${id}/`)
      .then(setData)
      .catch(err => setError(err instanceof Error ? err.message : 'Could not load this instructor.'))
      .finally(() => setLoading(false));
  }, [id]);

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
          </div>
        </div>
      </section>

      <div className="statgrid">
        <div className="stat"><span>Courses taught</span><b>{courses.length}</b><small>Published courses</small></div>
        <div className="stat"><span>Students</span><b>{data.students}</b><small>Across all courses</small></div>
        <div className="stat"><span>Average rating</span><b>{data.average_rating ? Number(data.average_rating).toFixed(1) : '—'}</b><small>{data.reviews} review{data.reviews === 1 ? '' : 's'}</small></div>
        <div className="stat"><span>Mentor sessions done</span><b>{data.sessions_completed}</b><small>Completed sessions</small></div>
      </div>

      <div className="dashboard-columns">
        <div className="panel">
          <div className="panel-head"><h2>Courses taught</h2></div>
          {courses.map(course => <div className="activity-row" key={course.id}><i>▸</i><span><b>{course.title}</b><small>{course.student_count ?? 0} students · {course.average_rating ? `${Number(course.average_rating).toFixed(1)} / 5` : 'No ratings yet'} · {course.lesson_count ?? 0} lessons</small><Link href={`/courses/${course.id}`} className="text-link">View course →</Link></span></div>)}
          {!courses.length && <LearnerEmpty>This instructor has no published courses yet.</LearnerEmpty>}
        </div>
        <div className="panel">
          <div className="panel-head"><h2>Mentor sessions</h2><Link href="/mentor-hiring">Mentor hiring</Link></div>
          {mentor ? <>
            <p><b>{mentor.hourly_rate} Tk</b> per hour · {mentor.is_available ? 'Available' : 'Not available'}</p>
            <h3>Expertise</h3>
            <p>{mentor.topics || mentor.mentor_expertise || instructor.expertise || 'Not listed yet.'}</p>
            {mentor.topics && (mentor.mentor_expertise || instructor.expertise) && (mentor.mentor_expertise || instructor.expertise) !== mentor.topics && <p className="muted">{mentor.mentor_expertise || instructor.expertise}</p>}
            <h3>Education &amp; qualifications</h3>
            <p>{mentor.qualifications || 'Not listed yet.'}</p>
            <Link href="/mentor-hiring" className="btn btn-primary">Book a mentor session</Link>
          </> : <p className="muted">This instructor does not offer mentor sessions yet.</p>}
        </div>
      </div>
    </>}
  </PortalShell>;
}
