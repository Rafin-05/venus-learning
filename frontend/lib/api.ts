export type User = {
  id: number; email: string; full_name: string; role: string; title?: string;
  bio?: string; expertise?: string; profile_pic?: string; is_verified: boolean; current_streak: number; points?: number;
};
export type EnrollmentItem = {id: number; course: Course; progress_percent: number; enrolled_at: string; completed_at?: string | null};
export type CertificateItem = {id: number; course: Course; certificate_no: string; issued_at: string};
export type CertificateVerification = {valid: boolean; learner_name?: string; course_title?: string; instructor_name?: string; issued_at?: string; certificate_no?: string};
export type MentorSessionItem = {id: number; student: number; student_name: string; mentor: number; mentor_name: string; topic: string; duration_hours: number; hourly_rate: string | number; pricing_type?: string; agreed_amount?: string | number | null; total_fee: string | number; scheduled_at: string; started_at?: string | null; ended_at?: string | null; elapsed_minutes?: number | null; meet_link?: string; status: string; payment_status: string};
export type ProctorEventItem = {id: number; session: number; event_type: string; severity: string; detail?: Record<string, unknown>; created_at: string};
export type ProctoredSessionItem = {id: number; learner: number; learner_name: string; quiz?: number | null; quiz_title?: string | null; course?: number | null; course_title?: string | null; contest?: number | null; contest_title?: string | null; quiz_attempt?: number | null; contest_attempt?: number | null; status: string; consent_given: boolean; consent_at?: string | null; started_at: string; ended_at?: string | null; risk_score: number; risk_band: string; event_count: number; events: ProctorEventItem[]; result_accepted?: boolean | null; reasons?: Array<{event_type: string; label: string; count: number; points_each: number; points: number}>; chances_used?: number; chances_remaining?: number; max_chances?: number};
export type MentorProfileItem = {id: number; user: number; mentor_name: string; mentor_email: string; mentor_picture?: string; mentor_title?: string; mentor_bio?: string; mentor_expertise?: string; qualifications: string; topics: string; hourly_rate: string | number; is_available: boolean};
export type FocusBadge = {target_minutes: 30 | 60; count: number};
export type FocusSession = {id: number; target_minutes: 30 | 60; started_at: string; ended_at?: string | null; focused_seconds: number; status: string; badge?: FocusBadge};
export type ProfileSummary = {
  user: User;
  enrollments?: EnrollmentItem[]; certificates?: CertificateItem[]; focus_badges?: FocusBadge[];
  courses?: Course[]; students?: number; average_rating?: number | null; reviews?: number;
  mentor_profile?: MentorProfileItem | null; sessions_completed?: number;
  upcoming_sessions?: MentorSessionItem[];
  users?: number; pending_courses?: number; issues?: number; courses_reviewed?: number; hackathons_awaiting_judging?: number; hackathon_results_submitted?: number;
};
export type MentorRatingItem = {id: number; student_name: string; rating: number; comment: string; created_at: string; topic?: string};
export type RateableMentorSession = {id: number; topic: string; scheduled_at: string};
export type InstructorProfile = {
  user: {id: number; full_name: string; title?: string; bio?: string; expertise?: string; profile_pic?: string};
  courses: Course[]; students: number; average_rating?: number | null; reviews: number;
  mentor_profile?: MentorProfileItem | null; sessions_completed: number;
  mentor_average_rating?: number | null; mentor_reviews?: number;
  mentor_ratings?: MentorRatingItem[]; rateable_sessions?: RateableMentorSession[];
};
export type CourseReviewItem = {id: number; course: number; reviewer?: number | null; reviewer_name?: string; decision: string; notes: string; created_at: string};
export type Course = {
  id: number; title: string; subtitle?: string; description: string; category: string; subcategory?: string;
  level: string; language?: string; thumbnail?: string; promo_video_url?: string; promo_provider_video_id?: string;
  outcomes?: string[]; target_audience?: string; prerequisites?: string;
  price?: number | string; is_free?: boolean; enrollment_open?: boolean; access_duration_days?: number | null;
  completion_threshold?: number; instructor_name?: string; status?: string;
  average_rating?: number; student_count?: number; lesson_count?: number;
  submitted_at?: string | null; latest_review?: CourseReviewItem | null; approved_by?: number | null; approved_by_name?: string; approved_by_tag?: string; approved_at?: string | null;
};

function errorText(value: unknown, prefix = ''): string {
  if (typeof value === 'string') return prefix ? `${prefix}: ${value}` : value;
  if (Array.isArray(value)) return value.map(item => errorText(item, prefix)).filter(Boolean).join('; ');
  if (value && typeof value === 'object') {
    return Object.entries(value).map(([key, item]) =>
      errorText(item, ['detail', 'message', 'non_field_errors'].includes(key) ? prefix : key.replaceAll('_', ' '))
    ).filter(Boolean).join('; ');
  }
  return '';
}

async function csrf(): Promise<string> {
  const response = await fetch('/api/auth/csrf/', { credentials: 'same-origin', cache: 'no-store' });
  if (!response.ok) throw new Error('Could not establish a secure session. Reload and try again.');
  const payload = await response.json();
  if (typeof payload.csrfToken !== 'string' || !payload.csrfToken) {
    throw new Error('The security token is missing. Reload and try again.');
  }
  return payload.csrfToken;
}

export async function api<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  if (!path.startsWith('/') || path.startsWith('//')) throw new Error('Invalid API path');
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  // Fetch a fresh token for each mutation: Django rotates it after authentication.
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) headers.set('X-CSRFToken', await csrf());
  let response: Response;
  try {
    response = await fetch(`/api${path}`, { ...options, headers, credentials: 'same-origin', cache: 'no-store' });
  } catch {
    throw new Error('The server could not be reached. Check your connection and try again.');
  }
  if (!response.ok) {
    let detail = '';
    try { detail = errorText(await response.json()); } catch { /* Do not render server HTML errors. */ }
    throw new Error(`${response.status}: ${detail || (response.status === 429 ? 'Too many attempts. Please wait before trying again.' : 'The request could not be completed.')}`);
  }
  if (response.status === 204) return undefined as T;
  const payload = await response.json();
  // These screens render complete collections; follow pagination rather than silently
  // dropping lessons, certificates, or moderation records after the first page.
  if (method === 'GET' && payload && Array.isArray(payload.results) && payload.next) {
    const expectedPath = new URL(`/api${path}`, 'https://venus.invalid').pathname;
    const items = [...payload.results];
    let next = payload.next;
    let pages = 1;
    while (next) {
      if (++pages > 500) throw new Error('This collection is too large. Narrow the search and try again.');
      const target = new URL(next, 'https://venus.invalid');
      if (target.pathname !== expectedPath) throw new Error('The server returned an invalid pagination link.');
      const pageResponse = await fetch(`${target.pathname}${target.search}`, {headers, credentials:'same-origin', cache:'no-store'});
      if (!pageResponse.ok) throw new Error(`Could not load the complete list (${pageResponse.status}). Please try again.`);
      const page = await pageResponse.json();
      if (!Array.isArray(page.results)) throw new Error('The server returned an invalid page.');
      items.push(...page.results);
      next = page.next;
    }
    return {...payload, results:items, next:null} as T;
  }
  return payload as T;
}

export const list = (data: any): any[] => Array.isArray(data) ? data : data?.results || [];
export const all = async <T = any>(path: string): Promise<T[]> => list(await api(path)) as T[];
export const post = <T = any>(path: string, body: unknown) => api<T>(path, { method: 'POST', body: JSON.stringify(body) });
export const patch = <T = any>(path: string, body: unknown) => api<T>(path, { method: 'PATCH', body: JSON.stringify(body) });

// Deep Focus: 30 or 60 minutes of video watching without switching tabs.
// Completing the benchmark earns a badge (counted per length); switching
// tabs ends the session with no badge. No points are involved.
export const startFocusSession = (target_minutes: 30 | 60) => post<FocusSession>('/focus-sessions/start/', {target_minutes});
export const heartbeatFocusSession = (id: number, focused_seconds: number) => post<FocusSession>(`/focus-sessions/${id}/heartbeat/`, {focused_seconds});
export const endFocusSession = (id: number, reason: 'interrupted' | 'completed') => post<FocusSession>(`/focus-sessions/${id}/end/`, {reason});
export const getFocusBadges = () => api<FocusBadge[]>('/focus-sessions/badges/');
