'use client';
import Link from 'next/link';
import type {Course} from '../lib/api';

export const COURSE_PLACEHOLDER = '/course-placeholder.png';

export function imageSource(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:') return url.href;
    // Uploaded thumbnails are served from FRONTEND_URL, which is plain http
    // on local installs. Accept same-origin http: URLs (and localhost) so
    // they render; arbitrary http: URLs still fall back (mixed content).
    if (url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1' || (typeof window !== 'undefined' && url.origin === window.location.origin))) return url.href;
    return fallback;
  }
  catch { return fallback; }
}
export default function CourseCard({course, index = 0}: {course: Course; index?: number}) {
  const fallback = COURSE_PLACEHOLDER;
  const isFree = course.is_free !== false;
  const price = isFree ? 'Free' : (course.price === undefined || course.price === '' ? 'Paid course' : String(course.price));
  return <article className="course-card">
    <Link className="course-cover" style={{display: 'block'}} href={`/courses/${course.id}`} aria-label={course.title} aria-hidden="true" tabIndex={-1}><img src={imageSource(course.thumbnail, fallback)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={event => {event.currentTarget.onerror = null; event.currentTarget.src = fallback;}}/></Link>
    <div className="course-body"><span className="tag">{course.category || 'Learning path'}</span>
      <h3 className="course-title"><Link href={`/courses/${course.id}`}>{course.title}</Link></h3>
      <p className="muted course-desc">{course.description || 'Build practical skills with a clear, guided curriculum.'}</p>
      <div className="meta"><span className="course-instructor">By {course.instructor_name || 'Venus instructor'}</span><span className="stars">{course.average_rating ? `★ ${Number(course.average_rating).toFixed(1)} / 5` : 'Not rated yet'}</span></div>
      <div className="course-foot"><span className={`course-price${isFree ? ' free' : ''}`}>{price}</span><span className="course-level">{course.level || 'All levels'}</span></div>
    </div>
  </article>;
}
