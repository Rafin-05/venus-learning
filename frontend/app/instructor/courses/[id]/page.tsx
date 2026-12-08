'use client';
import VenusLoading from '../../../../components/VenusLoading';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import PortalShell from '../../../../components/PortalShell';
import SuccessMessage from '../../../../components/SuccessMessage';
import { api, list, patch, post } from '../../../../lib/api';
import AssetUpload from '../../../../components/AssetUpload';
import CourseExamPanel, { type ExamQuizItem } from '../../../../components/CourseExamPanel';
import VenusModal from '../../../../components/VenusModal';
import ResultPopup, { type ResultPopupResult } from '../../../../components/ResultPopup';

type Lesson = { id: number; title: string; description?: string; lesson_type: string; content: string; video_url: string; provider?: string; provider_video_id?: string; document_url: string; coding_language: string; coding_boilerplate: string; coding_expected_output: string; position: number; duration_seconds?: number | null; is_preview?: boolean; is_required?: boolean; unit: number };
type Unit = { id: number; title: string; position: number; lessons: Lesson[] };
type Course = { id: number; title: string; subtitle?: string; description: string; category: string; subcategory?: string; level: string; language?: string; thumbnail: string; promo_video_url?: string; outcomes?: string[]; target_audience?: string; prerequisites?: string; price?: number | string; is_free?: boolean; enrollment_open?: boolean; access_duration_days?: number | null; completion_threshold?: number; status: string; units: Unit[] };

// Video is the common lesson type, so a new lesson starts as a video lesson.
const blankLesson = () => ({ title: '', description: '', lesson_type: 'video', content: '', video_url: '', document_url: '', coding_language: '', coding_boilerplate: '', coding_expected_output: '', duration_seconds: '' as any, is_preview: false, is_required: true });
const CODING_LANGUAGES = ['python', 'javascript', 'java', 'cpp', 'c', 'go', 'rust'];
const assetIdFromUrl = (url: string) => url.match(/\/uploads\/([0-9a-f-]{36})\/content\//)?.[1] || '';

// Video length, read the same way the learning page reads it: the
// YouTube IFrame API player reports the real duration (the backend has
// no duration lookup — video.py only extracts/validates the video ID).
// The editor probes the video with a tiny hidden player; if that fails
// the duration stays a manual field and saving is never blocked.
declare global { interface Window { YT?: any; onYouTubeIframeAPIReady?: () => void; } }
let ytApiPromise: Promise<any> | null = null;
function loadYouTubeApi(): Promise<any> {
  if (typeof window === 'undefined') return Promise.reject(new Error('YouTube API needs a browser.'));
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { try { previous?.(); } catch { /* ignore */ } resolve(window.YT); };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.async = true;
    tag.onerror = () => { ytApiPromise = null; reject(new Error('YouTube API failed to load.')); };
    document.body.appendChild(tag);
    setTimeout(() => { ytApiPromise = null; reject(new Error('YouTube API timed out.')); }, 15000);
  });
  return ytApiPromise;
}
function youtubeIdFromUrl(value: string) {
  const v = (value || '').trim();
  if (/^[\w-]{11}$/.test(v)) return v;
  try {
    const url = new URL(v);
    if (!['http:', 'https:'].includes(url.protocol)) return '';
    const host = url.hostname.toLowerCase();
    let id = '';
    if (host === 'youtu.be') id = url.pathname.slice(1).split('/')[0];
    else if (['www.youtube.com', 'youtube.com', 'm.youtube.com', 'www.youtube-nocookie.com', 'youtube-nocookie.com'].includes(host)) id = url.searchParams.get('v') || url.pathname.match(/^\/(?:embed|shorts|live|v)\/([\w-]+)/)?.[1] || '';
    return /^[\w-]{11}$/.test(id) ? id : '';
  } catch { return ''; }
}
function formatDuration(total: number) {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m > 0 ? `${m}m ${String(s).padStart(2, '0')}s` : `${s}s`;
}

export default function CourseEditor() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const courseId = Number(id);
  const [c, setC] = useState<Course | null>(null);
  const [f, setF] = useState({ title: '', subtitle: '', description: '', category: '', subcategory: '', level: '', language: 'en', thumbnail: '', promo_video_url: '', outcomesText: '', target_audience: '', prerequisites: '', is_free: true, price: '0.00', enrollment_open: true, access_duration_days: '', completion_threshold: 90 });
  const [l, setL] = useState<any>(blankLesson());
  const [unitTitle, setUnitTitle] = useState('');
  const [selected, setSelected] = useState<number | null>(null);
  const [editLesson, setEditLesson] = useState<number | null>(null);
  const [editUnit, setEditUnit] = useState<number | null>(null);
  // Which unit the lesson form is open for (null = closed). The form
  // opens in a centred popup, so the unit is already set — no dropdown
  // to re-pick, no scrolling down to a separate panel.
  const [lessonFormUnit, setLessonFormUnit] = useState<number | null>(null);
  // Result of the last lesson save, shown in a small popup that
  // disappears on its own — no scrolling to check whether it uploaded.
  const [result, setResult] = useState<ResultPopupResult | null>(null);
  const [durationStatus, setDurationStatus] = useState('');
  const ytPlayerRef = useRef<any>(null);
  const ytProbeVideoRef = useRef('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [students, setStudents] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [attempts, setAttempts] = useState<any[]>([]);
  const [quizzes, setQuizzes] = useState<ExamQuizItem[]>([]);
  const [examOpenRequest, setExamOpenRequest] = useState<{ kind: 'final' | 'quiz'; seq: number; unitId?: number; quizId?: number } | null>(null);
  const [resources, setResources] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [resourceForm, setResourceForm] = useState({ title: '', description: '', lesson: '', external_url: '', asset: '' });
  const [assignmentForm, setAssignmentForm] = useState({ title: '', instructions: '', due_at: '', max_points: 100, rubric: '', accepted_types: 'both', is_required: false, lesson: '' });
  const [subs, setSubs] = useState<Record<number, any[]>>({});
  const [gradeForm, setGradeForm] = useState<Record<number, { score: string; feedback: string; status: string }>>({});

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const x = await api<Course>(`/courses/${id}/`);
      setC(x);
      const [studentData, reviewData, historyData, resourceData, assignmentData, quizData, attemptData] = await Promise.all([
        api(`/courses/${id}/students/`), api(`/courses/${id}/reviews/`), api(`/courses/${id}/review-history/`).catch(() => []),
        api(`/resources/?course=${id}`), api(`/assignments/?course=${id}`), api(`/quizzes/?course=${id}`).catch(() => []), api(`/quiz-attempts/?course=${id}`).catch(() => []),
      ]);
      setStudents(list(studentData)); setReviews(list(reviewData)); setHistory(list(historyData));
      setResources(list(resourceData)); setAssignments(list(assignmentData)); setQuizzes(list(quizData)); setAttempts(list(attemptData));
      setF({
        title: x.title, subtitle: x.subtitle || '', description: x.description, category: x.category, subcategory: x.subcategory || '',
        level: x.level || '', language: x.language || 'en', thumbnail: x.thumbnail || '', promo_video_url: x.promo_video_url || '',
        outcomesText: (x.outcomes || []).join('\n'), target_audience: x.target_audience || '', prerequisites: x.prerequisites || '',
        is_free: x.is_free !== false, price: x.is_free === false ? String(x.price ?? '0.00') : '0.00',
        enrollment_open: x.enrollment_open !== false, access_duration_days: x.access_duration_days ? String(x.access_duration_days) : '',
        completion_threshold: x.completion_threshold ?? 90,
      });
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load course.'); } finally { setLoading(false); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);

  // Auto-fill the duration for a video lesson from the video itself.
  // Runs only when the pasted URL points at a different YouTube video;
  // a failed lookup only sets a hint — saving is never blocked.
  useEffect(() => {
    if (l.lesson_type !== 'video') {
      setDurationStatus('');
      try { ytPlayerRef.current?.destroy?.(); } catch { /* already gone */ }
      ytPlayerRef.current = null;
      ytProbeVideoRef.current = '';
      return;
    }
    const videoId = youtubeIdFromUrl(l.video_url || '');
    if (!videoId) { setDurationStatus(''); return; }
    if (videoId === ytProbeVideoRef.current) return;
    ytProbeVideoRef.current = videoId;
    let cancelled = false;
    setDurationStatus('Reading the video length…');
    const destroyProbe = () => { try { ytPlayerRef.current?.destroy?.(); } catch { /* already gone */ } ytPlayerRef.current = null; };
    loadYouTubeApi().then((YT) => {
      if (cancelled) return;
      destroyProbe();
      const el = document.getElementById('yt-duration-probe');
      if (!el) { setDurationStatus('Could not read the video length — enter the duration manually.'); return; }
      let attempts = 0;
      const read = (player: any) => {
        if (cancelled) return;
        let d = 0;
        try { d = Math.floor(player.getDuration() || 0); } catch { d = 0; }
        if (d > 0) {
          setL((x: any) => ({ ...x, duration_seconds: d }));
          setDurationStatus(`Duration filled automatically: ${formatDuration(d)}. You can still change it.`);
        } else if (attempts < 3) {
          attempts += 1;
          setTimeout(() => read(player), 1000);
        } else {
          setDurationStatus('Could not read the video length — enter the duration manually.');
        }
      };
      try {
        ytPlayerRef.current = new YT.Player('yt-duration-probe', {
          videoId,
          width: 1, height: 1,
          playerVars: { autoplay: 0 },
          events: {
            onReady: (e: any) => read(e.target),
            onError: () => { if (!cancelled) setDurationStatus('Could not read the video length — enter the duration manually.'); },
          },
        });
      } catch {
        if (!cancelled) setDurationStatus('Could not read the video length — enter the duration manually.');
      }
    }).catch(() => { if (!cancelled) setDurationStatus('Could not read the video length — enter the duration manually.'); });
    return () => { cancelled = true; destroyProbe(); };
  }, [l.lesson_type, l.video_url]);

  // Never leave a probe player behind when the editor unmounts.
  useEffect(() => () => { try { ytPlayerRef.current?.destroy?.(); } catch { /* already gone */ } }, []);

  const fail = (e: unknown, fallback: string) => setError(e instanceof Error ? e.message : fallback);

  async function saveCourse(e: FormEvent) {
    e.preventDefault();
    if (!f.title.trim() || !f.description.trim()) { setError('Title and description are required.'); return; }
    setBusy(true); setError('');
    try {
      await patch(`/courses/${courseId}/`, {
        title: f.title.trim(), subtitle: f.subtitle.trim(), description: f.description.trim(),
        category: f.category.trim(), subcategory: f.subcategory.trim(), level: f.level, language: f.language || 'en',
        thumbnail: f.thumbnail, promo_video_url: f.promo_video_url.trim(),
        outcomes: f.outcomesText.split('\n').map(s => s.trim()).filter(Boolean),
        target_audience: f.target_audience.trim(), prerequisites: f.prerequisites.trim(),
        is_free: f.is_free, price: f.is_free ? '0.00' : f.price, enrollment_open: f.enrollment_open,
        access_duration_days: f.access_duration_days === '' ? null : Number(f.access_duration_days),
        completion_threshold: f.completion_threshold,
      });
      setNotice('Course details saved. Editing a published course sends it back for review.');
      await load();
    } catch (e) { fail(e, 'Unable to save course.'); } finally { setBusy(false); }
  }

  async function submitReview() {
    setBusy(true); setError(''); setNotice('');
    try {
      await post(`/courses/${courseId}/submit-review/`, {});
      router.push(`/instructor/courses/${courseId}/review-submitted`);
    } catch (e) { fail(e, 'Unable to submit for review.'); } finally { setBusy(false); }
  }

  async function saveUnit(e: FormEvent) {
    e.preventDefault();
    if (!unitTitle.trim()) { setError('Unit title is required.'); return; }
    setBusy(true);
    try {
      if (editUnit) await patch(`/units/${editUnit}/`, { title: unitTitle });
      else await post('/units/', { course: courseId, title: unitTitle, position: c?.units.length || 0 });
      setUnitTitle(''); setEditUnit(null); await load();
    } catch (e) { fail(e, 'Unable to save unit.'); } finally { setBusy(false); }
  }

  async function remove(path: string) {
    if (!window.confirm('Delete this item? This cannot be undone.')) return;
    setBusy(true);
    try { await api(path, { method: 'DELETE' }); await load(); } catch (e) { fail(e, 'Unable to delete item.'); } finally { setBusy(false); }
  }

  async function move(u: Unit, d: number) {
    const n = c?.units.find(x => x.position === u.position + d);
    if (!n) return;
    setBusy(true);
    try { await patch(`/units/${u.id}/`, { position: n.position }); await patch(`/units/${n.id}/`, { position: u.position }); await load(); } catch (e) { fail(e, 'Unable to reorder units.'); } finally { setBusy(false); }
  }

  function openLessonForm(unit: Unit, lesson?: Lesson) {
    setSelected(unit.id);
    setLessonFormUnit(unit.id);
    setEditLesson(lesson ? lesson.id : null);
    setDurationStatus('');
    ytProbeVideoRef.current = '';
    setL(lesson ? { ...blankLesson(), ...lesson, duration_seconds: lesson.duration_seconds ?? '' } : blankLesson());
    setError('');
    // No scrolling: the form opens in a centred popup in the middle
    // of the screen, so it is already in view.
  }

  function closeLessonForm() {
    setLessonFormUnit(null);
    setEditLesson(null);
    setDurationStatus('');
    setL(blankLesson());
  }

  // Switching lesson type clears the fields that belong to the other
  // types, so a document lesson never saves a stale video URL (and
  // vice versa).
  function changeLessonType(next: string) {
    setL((x: any) => ({
      ...x,
      lesson_type: next,
      video_url: next === 'video' ? x.video_url : '',
      document_url: next === 'document' ? x.document_url : '',
      duration_seconds: next === 'video' ? x.duration_seconds : '',
      coding_language: next === 'coding' ? (x.coding_language || 'python') : '',
      coding_boilerplate: next === 'coding' ? x.coding_boilerplate : '',
      coding_expected_output: next === 'coding' ? x.coding_expected_output : '',
    }));
    setDurationStatus('');
  }

  async function saveLesson(e: FormEvent) {
    e.preventDefault();
    if (selected === null || !l.title.trim()) { setResult({ kind: 'error', title: editLesson ? 'Failed to update lesson' : 'Failed to add lesson', message: 'Select a unit and provide a lesson title.' }); return; }
    setBusy(true);
    try {
      const body = { ...l, unit: selected, duration_seconds: l.duration_seconds === '' ? null : Number(l.duration_seconds), ...(editLesson ? {} : { position: c?.units.find(u => u.id === selected)?.lessons.length || 0 }) };
      if (editLesson) await patch(`/lessons/${editLesson}/`, body);
      else await post('/lessons/', body);
      await load();
      // The add-form popup closes first and the success popup replaces
      // it, then disappears on its own after 3 seconds.
      const wasEdit = Boolean(editLesson);
      closeLessonForm();
      setResult({
        kind: 'success',
        title: wasEdit ? 'Lesson updated successfully' : 'Lesson added successfully',
        message: wasEdit ? 'Your changes are now in the course builder.' : 'It is now listed inside its unit.',
      });
    } catch (e) {
      // The form stays open underneath the failure popup, so the
      // instructor can fix the lesson once the popup disappears.
      setResult({ kind: 'error', title: editLesson ? 'Failed to update lesson' : 'Failed to add lesson', message: e instanceof Error ? e.message : 'Unable to save lesson.' });
    } finally { setBusy(false); }
  }

  async function saveResource(e: FormEvent) {
    e.preventDefault();
    if (!resourceForm.title.trim()) { setError('Resource title is required.'); return; }
    setBusy(true);
    try {
      await post('/resources/', { course: courseId, lesson: resourceForm.lesson ? Number(resourceForm.lesson) : null, title: resourceForm.title.trim(), description: resourceForm.description.trim(), external_url: resourceForm.external_url.trim(), asset: resourceForm.asset || null });
      setResourceForm({ title: '', description: '', lesson: '', external_url: '', asset: '' }); await load();
    } catch (e) { fail(e, 'Unable to save resource.'); } finally { setBusy(false); }
  }

  async function saveAssignment(e: FormEvent) {
    e.preventDefault();
    if (!assignmentForm.title.trim() || !assignmentForm.instructions.trim()) { setError('Assignment title and instructions are required.'); return; }
    setBusy(true);
    try {
      await post('/assignments/', { course: courseId, lesson: assignmentForm.lesson ? Number(assignmentForm.lesson) : null, title: assignmentForm.title.trim(), instructions: assignmentForm.instructions.trim(), due_at: assignmentForm.due_at || null, max_points: assignmentForm.max_points, rubric: assignmentForm.rubric.trim(), accepted_types: assignmentForm.accepted_types, is_required: assignmentForm.is_required });
      setAssignmentForm({ title: '', instructions: '', due_at: '', max_points: 100, rubric: '', accepted_types: 'both', is_required: false, lesson: '' }); await load();
    } catch (e) { fail(e, 'Unable to save assignment.'); } finally { setBusy(false); }
  }

  async function loadSubs(assignmentId: number) {
    try { const rows = list(await api(`/assignment-submissions/?assignment=${assignmentId}`)); setSubs(old => ({ ...old, [assignmentId]: rows })); } catch (e) { fail(e, 'Unable to load submissions.'); }
  }

  async function grade(submissionId: number, assignmentId: number) {
    const g = gradeForm[submissionId];
    if (!g) return;
    setBusy(true);
    try {
      await post(`/assignment-submissions/${submissionId}/grade/`, { score: g.status === 'graded' ? Number(g.score) : null, feedback: g.feedback, status: g.status });
      await loadSubs(assignmentId);
    } catch (e) { fail(e, 'Unable to grade submission.'); } finally { setBusy(false); }
  }

  // The lesson form, shown inside the centred popup — the unit is
  // already set, so there is no unit dropdown to re-pick. Only the
  // fields for the chosen lesson type are shown.
  const renderLessonForm = (unit: Unit) => (
    <div id={`lesson-form-${unit.id}`}>
      <h3 style={{ paddingRight: 40 }}>{editLesson ? 'Edit lesson' : 'New lesson'} — {unit.title}</h3>
      <form onSubmit={saveLesson}>
        <div className="field"><label>Unit</label><p className="muted" style={{ margin: 0 }}>{unit.title}</p></div>
        <div className="field"><label htmlFor="lesson-title">Title *</label><input id="lesson-title" required value={l.title} onChange={e => setL({ ...l, title: e.target.value })} /></div>
        <div className="field"><label htmlFor="lesson-description">Description</label><textarea id="lesson-description" rows={2} value={l.description} onChange={e => setL({ ...l, description: e.target.value })} /></div>
        <div className="field"><label htmlFor="lesson-type">Lesson type</label><select id="lesson-type" value={l.lesson_type} onChange={e => changeLessonType(e.target.value)}><option value="video">Video</option><option value="document">Document</option><option value="coding">Coding</option></select></div>
        {l.lesson_type === 'video' && <>
          <div className="field"><label htmlFor="lesson-video">Video URL (YouTube)</label><input id="lesson-video" type="url" value={l.video_url} onChange={e => setL({ ...l, video_url: e.target.value })} placeholder="https://www.youtube.com/watch?v=…" /><small className="muted">The YouTube video ID is extracted and validated on the server. Unlisted videos can be embedded for enrolled learners but are not private.</small></div>
          <div className="field"><label htmlFor="lesson-duration">Duration (seconds)</label><input id="lesson-duration" type="number" min="0" value={l.duration_seconds} onChange={e => setL({ ...l, duration_seconds: e.target.value })} /><small className="muted">{durationStatus || 'Paste a YouTube link above and the duration is filled in automatically. You can still type it in.'}</small></div>
          <div id="yt-duration-probe" aria-hidden="true" style={{ width: 1, height: 1, overflow: 'hidden', position: 'absolute', opacity: 0, pointerEvents: 'none' }} />
        </>}
        {l.lesson_type === 'document' && <>
          <AssetUpload purpose="document" course={courseId} onUploaded={url => setL((x: any) => ({ ...x, document_url: url }))} />
          {l.document_url && <p className="muted">Uploaded document: <a href={l.document_url} target="_blank" rel="noopener noreferrer">Open document ↗</a> · <button type="button" className="btn btn-soft" onClick={() => setL((x: any) => ({ ...x, document_url: '' }))}>Remove document</button></p>}
        </>}
        {(l.lesson_type === 'video' || l.lesson_type === 'document' || l.lesson_type === 'coding') && <>
          <div className="field"><label htmlFor="lesson-content">Content / instructions</label><textarea id="lesson-content" rows={3} value={l.content} onChange={e => setL({ ...l, content: e.target.value })} /></div>
        </>}
        {l.lesson_type === 'coding' && <>
          <div className="field"><label htmlFor="lesson-lang">Coding language</label><select id="lesson-lang" value={l.coding_language} onChange={e => setL({ ...l, coding_language: e.target.value })}>{CODING_LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}</select></div>
          <div className="field"><label htmlFor="lesson-boiler">Coding boilerplate</label><textarea id="lesson-boiler" rows={3} value={l.coding_boilerplate} onChange={e => setL({ ...l, coding_boilerplate: e.target.value })} /></div>
          <div className="field"><label htmlFor="lesson-output">Coding expected output</label><textarea id="lesson-output" rows={3} value={l.coding_expected_output} onChange={e => setL({ ...l, coding_expected_output: e.target.value })} /></div>
        </>}
        {l.lesson_type === 'quiz' && <p className="muted">Quizzes are created on the <a href="/instructor/quizzes">quiz page</a> and linked to a lesson there. This lesson is the placeholder that shows in the curriculum.</p>}
        {l.lesson_type === 'assignment' && <p className="muted">Assignments are created in the Assignments section below and linked to a lesson there. This lesson is the placeholder that shows in the curriculum.</p>}
        {l.lesson_type === 'resource' && <p className="muted">Files are added in the Learning resources section below, attached to a lesson. This lesson is the placeholder that shows in the curriculum.</p>}
        <div className="field"><label><input type="checkbox" checked={l.is_preview} onChange={e => setL({ ...l, is_preview: e.target.checked })} /> Free preview — anyone can watch this lesson on the approved course page</label></div>
        <div className="field"><label><input type="checkbox" checked={l.is_required} onChange={e => setL({ ...l, is_required: e.target.checked })} /> Required for course completion</label></div>
        <button className="btn btn-primary" disabled={busy || selected === null}>{busy ? 'Saving…' : editLesson ? 'Save lesson' : 'Add lesson'}</button>{' '}
        {editLesson
          ? <button type="button" className="btn btn-soft" onClick={closeLessonForm}>Cancel</button>
          : <button type="button" className="btn btn-soft" onClick={closeLessonForm}>Done</button>}
      </form>
    </div>
  );

  if (loading && !c) return <PortalShell title="Course editor" role="Instructor"><VenusLoading label="Loading curriculum…"/></PortalShell>;
  const allLessons = c?.units.flatMap(u => u.lessons) || [];
  const existingFinal = quizzes.find(q => q.is_final);
  const unitQuizzes = (unitId: number) => quizzes.filter(q => !q.is_final && q.unit === unitId);
  const unassignedQuizzes = quizzes.filter(q => !q.is_final && !q.unit);
  const quizCount = quizzes.filter(q => !q.is_final).length;
  // The unit the lesson popup is open for, if any.
  const lessonFormUnitData = lessonFormUnit === null ? null : c?.units.find(u => u.id === lessonFormUnit) ?? null;
  const builderChecks = [Boolean(c?.units.length), allLessons.length > 0, quizCount > 0, Boolean(existingFinal)];
  const builderProgress = Math.round((builderChecks.filter(Boolean).length / builderChecks.length) * 100);
  const nextStep = !c?.units.length
    ? 'Add your first unit in the Build Course panel.'
    : allLessons.length === 0
      ? 'Add a lesson inside Unit 1.'
      : quizCount === 0
        ? 'Add a quiz inside the unit it checks.'
        : !existingFinal
          ? 'Add the one course final exam, or leave it out if this course does not need one.'
          : 'Course structure is complete: units, lessons, unit quizzes, and one final exam.';
  return <PortalShell title={c?.title || 'Course editor'} role="Instructor">
    <div className="panel">
      <h2>Course details</h2>
      <p className="muted">Status: <b>{c?.status}</b>{c?.status === 'draft' ? ' — not submitted yet. Learners cannot see it, and no judge review is open.' : c?.status === 'pending' ? ' — submitted and awaiting judge review. Learners cannot see it yet.' : c?.status === 'approved' ? ' — visible to learners.' : c?.status === 'rejected' ? ' — sent back by a judge. Read the review notes below, fix the course, and resubmit.' : ''}</p>
      {error && <div className="form-error" role="alert">{error}</div>}
      {notice && <SuccessMessage>{notice}</SuccessMessage>}
      <AssetUpload purpose="thumbnail" course={courseId} onUploaded={url => setF(x => ({ ...x, thumbnail: url }))} />
      {f.thumbnail && <img src={f.thumbnail} alt="Course thumbnail preview" style={{ width: '100%', maxWidth: 320, borderRadius: 12, marginTop: 8 }} />}
      <form onSubmit={saveCourse}>
        <div className="field"><label htmlFor="title">Title *</label><input id="title" required value={f.title} onChange={e => setF({ ...f, title: e.target.value })} /></div>
        <div className="field"><label htmlFor="subtitle">Subtitle</label><input id="subtitle" value={f.subtitle} onChange={e => setF({ ...f, subtitle: e.target.value })} /></div>
        <div className="field"><label htmlFor="description">Description *</label><textarea id="description" rows={5} required value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></div>
        <div className="field"><label htmlFor="category">Category</label><input id="category" value={f.category} onChange={e => setF({ ...f, category: e.target.value })} /></div>
        <div className="field"><label htmlFor="subcategory">Subcategory</label><input id="subcategory" value={f.subcategory} onChange={e => setF({ ...f, subcategory: e.target.value })} /></div>
        <div className="field"><label htmlFor="level">Level</label><select id="level" value={f.level} onChange={e => setF({ ...f, level: e.target.value })}><option value="">Choose a level</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></div>
        <div className="field"><label htmlFor="language">Language</label><input id="language" value={f.language} onChange={e => setF({ ...f, language: e.target.value })} /></div>
        <div className="field"><label htmlFor="promo">Promotional video (YouTube link)</label><input id="promo" type="url" value={f.promo_video_url} onChange={e => setF({ ...f, promo_video_url: e.target.value })} /></div>
        <div className="field"><label htmlFor="outcomes">What learners will learn (one per line)</label><textarea id="outcomes" rows={4} value={f.outcomesText} onChange={e => setF({ ...f, outcomesText: e.target.value })} /></div>
        <div className="field"><label htmlFor="audience">Target audience</label><textarea id="audience" rows={2} value={f.target_audience} onChange={e => setF({ ...f, target_audience: e.target.value })} /></div>
        <div className="field"><label htmlFor="prereq">Prerequisites</label><textarea id="prereq" rows={2} value={f.prerequisites} onChange={e => setF({ ...f, prerequisites: e.target.value })} /></div>
        <div className="field"><label><input type="checkbox" checked={f.is_free} onChange={e => setF({ ...f, is_free: e.target.checked })} /> Free course</label></div>
        {!f.is_free && <div className="field"><label htmlFor="price">Price</label><input id="price" type="number" min="0" step="0.01" value={f.price} onChange={e => setF({ ...f, price: e.target.value })} /></div>}
        <div className="field"><label><input type="checkbox" checked={f.enrollment_open} onChange={e => setF({ ...f, enrollment_open: e.target.checked })} /> Enrollment open</label></div>
        <div className="field"><label htmlFor="access">Access duration (days, blank = no expiry)</label><input id="access" type="number" min="1" value={f.access_duration_days} onChange={e => setF({ ...f, access_duration_days: e.target.value })} /></div>
        <div className="field"><label htmlFor="threshold">Video completion threshold (%)</label><input id="threshold" type="number" min="1" max="100" value={f.completion_threshold} onChange={e => setF({ ...f, completion_threshold: Number(e.target.value) })} /></div>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save course details'}</button>{' '}
        <button type="button" className="btn btn-soft" disabled={busy} onClick={submitReview}>Submit for judge review</button>
      </form>
      {history.length > 0 && <div style={{ marginTop: 16 }}><h3>Review history</h3>{history.map((h: any) => <p key={h.id} className="muted">{h.decision.replaceAll('_', ' ')} · {h.reviewer_name || (h.decision === 'submitted' ? 'Instructor' : 'Judge')}{h.notes ? ` — ${h.notes}` : ''} · {h.created_at ? new Date(h.created_at).toLocaleString() : ''}</p>)}</div>}
    </div>

    <div className="course-builder">
      <div className="course-builder-head">
        <div><h3>Course builder</h3><p>Follow the vertical path: lessons and quizzes live <b>inside their unit</b>. The final exam is separate — <b>one for the whole course</b>, after all units.</p></div>
        <div className="course-builder-progress" aria-label="Course builder progress"><div className="course-builder-progress-ring" style={{ '--builder-progress': builderProgress + '%' } as any}><div><b>{builderProgress}%</b></div></div><small>Course structure</small></div>
      </div>
      <div className="course-builder-layout">
        <div className="course-builder-path">
          {(!c?.units.length) && <div className="course-builder-unit"><div className="course-builder-empty"><b>Start with Unit 1.</b><br />Add a unit in the Build Course panel, then add its lessons and quizzes inside it.</div></div>}
          {c?.units.map((u, unitIndex) => {
            const quizzesInUnit = unitQuizzes(u.id);
            return <section className="course-builder-unit" key={u.id}>
              <div className="course-builder-unit-head">
                <div><span className="course-builder-badge">Unit {unitIndex + 1}</span><h3 style={{ marginTop: 10 }}>{u.title}</h3><p>{u.lessons.length} lesson(s) · {quizzesInUnit.length} quiz(zes) in this unit</p></div>
                <span className="course-builder-item-actions"><button className="btn btn-soft" onClick={() => { setEditUnit(u.id); setUnitTitle(u.title); }}>Rename</button><button className="btn btn-soft" disabled={!u.position || busy} onClick={() => void move(u, -1)}>↑</button><button className="btn btn-soft" disabled={u.position === c.units.length - 1 || busy} onClick={() => void move(u, 1)}>↓</button><button className="btn btn-soft" onClick={() => void remove(`/units/${u.id}/`)}>Delete</button></span>
              </div>
              {u.lessons.length === 0 && quizzesInUnit.length === 0
                ? <div className="course-builder-empty">This unit is empty. Add a lesson first, then add a quiz here to check this unit.</div>
                : <div className="course-builder-items">
                    {u.lessons.map(x => <div className="course-builder-item is-lesson" key={`lesson-${x.id}`}><div><b>Lesson {x.position + 1}: {x.title}</b><small>{x.lesson_type}{x.is_preview ? ' · free preview' : ''}{x.is_required === false ? ' · optional' : ''}{x.provider_video_id ? ` · YouTube ${x.provider_video_id}` : ''}</small></div><span className="course-builder-item-actions"><button className="btn btn-soft" onClick={() => openLessonForm(u, x)}>Edit</button><button className="btn btn-soft" onClick={() => void remove(`/lessons/${x.id}/`)}>Delete</button></span></div>)}
                    {quizzesInUnit.map(q => <div className="course-builder-item is-quiz" key={`quiz-${q.id}`}><div><b>Unit quiz: {q.title}</b><small>{q.questions?.length || 0} question(s) · pass {q.pass_percentage}%{q.lesson ? ' · linked to a lesson in this unit' : ' · whole-unit quiz'}</small></div><span className="course-builder-item-actions"><button className="btn btn-soft" onClick={() => setExamOpenRequest({ kind: 'quiz', seq: Date.now(), quizId: q.id })}>Edit quiz</button></span></div>)}
                  </div>}
              <div className="course-builder-unit-actions">
                <button type="button" className="course-builder-action is-lesson" onClick={() => openLessonForm(u)}><span><b>+ Add Lesson</b><small>Inside Unit {unitIndex + 1}</small></span></button>
                <button type="button" className="course-builder-action is-quiz" onClick={() => setExamOpenRequest({ kind: 'quiz', seq: Date.now(), unitId: u.id })}><span><b>+ Add Quiz</b><small>Checks Unit {unitIndex + 1}</small></span></button>
              </div>
            </section>;
          })}
          <section className="course-builder-final">
            <div className="course-builder-final-head">
              <div><span className="course-builder-badge">Course level · one only</span><h3 style={{ marginTop: 10 }}>{existingFinal ? existingFinal.title : 'Final Exam'}</h3><p>{existingFinal ? 'This is the course’s only final exam. Edit it here; another cannot be added.' : 'Optional. Add one final exam for the whole course after the units.'}</p></div>
              <button type="button" className="course-builder-action is-final" style={{ width: 'auto' }} onClick={() => setExamOpenRequest({ kind: 'final', seq: Date.now(), quizId: existingFinal?.id })}><span><b>{existingFinal ? 'Edit Final Exam' : '+ Add Final Exam'}</b><small>{existingFinal ? 'One per course' : 'Course level only'}</small></span></button>
            </div>
          </section>
          {unassignedQuizzes.length > 0 && <section className="course-builder-supplementary"><h3>Quizzes not assigned to a unit</h3><p className="muted">These older quizzes are shown here so nothing is hidden. Edit each one and choose its unit.</p><div className="course-builder-items">{unassignedQuizzes.map(q => <div className="course-builder-item is-quiz" key={q.id}><div><b>{q.title}</b><small>Not assigned to a unit yet</small></div><span className="course-builder-item-actions"><button className="btn btn-soft" onClick={() => setExamOpenRequest({ kind: 'quiz', seq: Date.now(), quizId: q.id })}>Assign / edit</button></span></div>)}</div></section>}
        </div>
        <aside className="course-builder-side">
          <div><h3>Build Course</h3><p>Add units here. Lessons and quizzes are added inside their unit on the path.</p></div>
          <div className="course-builder-next"><b>Next recommended step</b><span>{nextStep}</span></div>
          <ul className="course-builder-checklist">
            <li>{c?.units.length ? '✓' : '○'} <span><b>Units</b> — {c?.units.length || 0} added</span></li>
            <li>{allLessons.length ? '✓' : '○'} <span><b>Lessons inside units</b> — {allLessons.length} added</span></li>
            <li>{quizCount ? '✓' : '○'} <span><b>Quizzes inside units</b> — {quizCount} added</span></li>
            <li>{existingFinal ? '✓' : '○'} <span><b>One course final exam</b> — {existingFinal ? 'added' : 'not added (optional)'}</span></li>
          </ul>
          <form onSubmit={saveUnit}>
            <div className="field"><label htmlFor="unit-title">{editUnit ? 'Rename unit' : 'New unit title'}</label><input id="unit-title" value={unitTitle} onChange={e => setUnitTitle(e.target.value)} placeholder="e.g. Getting started" /></div>
            <button className="course-builder-action is-unit" disabled={busy}><span><b>{editUnit ? 'Save Unit' : '+ Add Unit'}</b><small>{editUnit ? 'Update this unit title' : 'Then add its lessons and quizzes inside it'}</small></span></button>
            {editUnit && <button type="button" className="btn btn-soft" style={{ marginTop: 10 }} onClick={() => { setEditUnit(null); setUnitTitle(''); }}>Cancel rename</button>}
          </form>
          <p className="muted">Tip: finish one unit’s lessons, add its quiz, then move to the next unit.</p>
        </aside>
      </div>
    </div>

    {/* Add / edit lesson opens in a centred popup in the middle of the
        screen, not inline inside the unit. */}
    {lessonFormUnitData && (
      <VenusModal open title={`${editLesson ? 'Edit lesson' : 'New lesson'} — ${lessonFormUnitData.title}`} onClose={closeLessonForm}>
        {renderLessonForm(lessonFormUnitData)}
      </VenusModal>
    )}

    <CourseExamPanel
      courseId={courseId}
      quizzes={quizzes}
      lessons={c?.units.flatMap(u => u.lessons.map(x => ({ id: x.id, title: `${u.title}: ${x.title}`, unit: u.id }))) || []}
      units={c?.units || []}
      onReload={load}
      openRequest={examOpenRequest}
    />

    {/* Lesson save result: a small popup that disappears on its own. */}
    <ResultPopup result={result} onClose={() => setResult(null)} />

    <div className="panel"><h2>Learning resources</h2><p className="muted">PDF and other files for the course, or attached to one lesson. Only enrolled learners can download them.</p>
      {resources.length === 0 ? <p className="muted">No resources yet.</p> : resources.map((r: any) => <div className="problem-row" key={r.id}><div><b>{r.title}</b><small className="muted">{r.lesson ? `Lesson ${r.lesson}` : 'Course level'} · {r.original_name || r.external_url || ''}</small></div><span><a className="btn btn-soft" href={r.download_url} target="_blank" rel="noopener noreferrer">Open</a> <button className="btn btn-soft" onClick={() => void remove(`/resources/${r.id}/`)}>Delete</button></span></div>)}
      <form onSubmit={saveResource} style={{ marginTop: 16 }}>
        <div className="field"><label htmlFor="res-title">Resource title</label><input id="res-title" required value={resourceForm.title} onChange={e => setResourceForm({ ...resourceForm, title: e.target.value })} /></div>
        <div className="field"><label htmlFor="res-desc">Description</label><textarea id="res-desc" rows={2} value={resourceForm.description} onChange={e => setResourceForm({ ...resourceForm, description: e.target.value })} /></div>
        <div className="field"><label htmlFor="res-lesson">Attach to lesson (optional)</label><select id="res-lesson" value={resourceForm.lesson} onChange={e => setResourceForm({ ...resourceForm, lesson: e.target.value })}><option value="">Course level</option>{allLessons.map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</select></div>
        <AssetUpload purpose="document" course={courseId} onUploaded={url => setResourceForm(x => ({ ...x, asset: assetIdFromUrl(url), external_url: '' }))} />
        {resourceForm.asset && <p className="muted">Uploaded file attached. Clear it to use a link instead: <button type="button" className="btn btn-soft" onClick={() => setResourceForm(x => ({ ...x, asset: '' }))}>Use a link</button></p>}
        {!resourceForm.asset && <div className="field"><label htmlFor="res-url">Or external link</label><input id="res-url" type="url" value={resourceForm.external_url} onChange={e => setResourceForm({ ...resourceForm, external_url: e.target.value })} /></div>}
        <button className="btn btn-primary" disabled={busy}>Add resource</button>
      </form>
    </div>

    <div className="panel"><h2>Assignments</h2><p className="muted">Homework with due dates and file or text submissions. Regular quizzes are added inside their unit in the course builder above; assignments remain course-level items.</p>
      {assignments.length === 0 ? <p className="muted">No assignments yet.</p> : assignments.map((a: any) => <div className="panel" key={a.id}>
        <div className="panel-head"><div><h3>{a.title}</h3><small className="muted">{a.max_points} points · {a.accepted_types}{a.is_required ? ' · required' : ''}{a.due_at ? ` · due ${new Date(a.due_at).toLocaleString()}` : ''}</small></div>
          <span><button className="btn btn-soft" onClick={() => void loadSubs(a.id)}>Submissions</button><button className="btn btn-soft" onClick={() => void remove(`/assignments/${a.id}/`)}>Delete</button></span>
        </div>
        <p>{a.instructions}</p>
        {(subs[a.id] || []).length === 0 ? <p className="muted">No submissions loaded.</p> : subs[a.id].map((s: any) => <div className="problem-row" key={s.id}><div><b>{s.learner_name || 'Learner'}</b><small className="muted">Attempt {s.attempt_no} · {s.status}{s.score !== null && s.score !== undefined ? ` · ${s.score} points` : ''}</small><p>{s.text_response}</p></div>
          <span>
            <input type="number" min="0" max={a.max_points} placeholder="Score" style={{ width: 80 }} value={gradeForm[s.id]?.score || ''} onChange={e => setGradeForm(old => ({ ...old, [s.id]: { ...(old[s.id] || { score: '', feedback: '', status: 'graded' }), score: e.target.value } }))} />
            <input type="text" placeholder="Feedback" value={gradeForm[s.id]?.feedback || ''} onChange={e => setGradeForm(old => ({ ...old, [s.id]: { ...(old[s.id] || { score: '', feedback: '', status: 'graded' }), feedback: e.target.value } }))} />
            <select value={gradeForm[s.id]?.status || 'graded'} onChange={e => setGradeForm(old => ({ ...old, [s.id]: { ...(old[s.id] || { score: '', feedback: '', status: 'graded' }), status: e.target.value } }))}><option value="graded">Graded</option><option value="needs_resubmission">Needs resubmission</option></select>
            <button className="btn btn-soft" onClick={() => void grade(s.id, a.id)}>Grade</button>
          </span></div>)}
      </div>)}
      <form onSubmit={saveAssignment} style={{ marginTop: 16 }}>
        <div className="field"><label htmlFor="asg-title">Title</label><input id="asg-title" required value={assignmentForm.title} onChange={e => setAssignmentForm({ ...assignmentForm, title: e.target.value })} /></div>
        <div className="field"><label htmlFor="asg-inst">Instructions</label><textarea id="asg-inst" rows={3} required value={assignmentForm.instructions} onChange={e => setAssignmentForm({ ...assignmentForm, instructions: e.target.value })} /></div>
        <div className="field"><label htmlFor="asg-due">Due date (optional)</label><input id="asg-due" type="datetime-local" value={assignmentForm.due_at} onChange={e => setAssignmentForm({ ...assignmentForm, due_at: e.target.value })} /></div>
        <div className="field"><label htmlFor="asg-points">Points</label><input id="asg-points" type="number" min="1" value={assignmentForm.max_points} onChange={e => setAssignmentForm({ ...assignmentForm, max_points: Number(e.target.value) })} /></div>
        <div className="field"><label htmlFor="asg-rubric">Rubric</label><textarea id="asg-rubric" rows={2} value={assignmentForm.rubric} onChange={e => setAssignmentForm({ ...assignmentForm, rubric: e.target.value })} /></div>
        <div className="field"><label htmlFor="asg-type">Accepted submission</label><select id="asg-type" value={assignmentForm.accepted_types} onChange={e => setAssignmentForm({ ...assignmentForm, accepted_types: e.target.value })}><option value="both">File or text</option><option value="file">File upload</option><option value="text">Text response</option></select></div>
        <div className="field"><label htmlFor="asg-lesson">Link to lesson (optional)</label><select id="asg-lesson" value={assignmentForm.lesson} onChange={e => setAssignmentForm({ ...assignmentForm, lesson: e.target.value })}><option value="">No lesson link</option>{allLessons.map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</select></div>
        <div className="field"><label><input type="checkbox" checked={assignmentForm.is_required} onChange={e => setAssignmentForm({ ...assignmentForm, is_required: e.target.checked })} /> Required for course completion</label></div>
        <button className="btn btn-primary" disabled={busy}>Add assignment</button>
      </form>
    </div>

    <div className="panel"><h2>Quiz attempts</h2>{attempts.length === 0 ? <p className="muted">No quiz attempts yet.</p> : attempts.map((a: any) => <div className="problem-row" key={a.id}><div><b>{a.learner_name || 'Learner'}</b><small className="muted">{a.quiz_title} · {a.score}/{a.total} ({Math.round(a.percentage)}%) · {a.passed ? 'Passed' : 'Not passed'}</small></div><small className="muted">{a.created_at ? new Date(a.created_at).toLocaleDateString() : ''}</small></div>)}</div>
    <div className="panel"><h2>Students</h2>{students.length === 0 ? <p className="muted">No enrolled students yet.</p> : students.map((student: any, i) => <div className="problem-row" key={student.id || i}><span>{student.full_name || student.email || student.learner_name || 'Student'}</span><small className="muted">{student.progress_percent === undefined ? 'Enrolled' : `${student.progress_percent}% complete`}</small></div>)}</div>
    <div className="panel"><h2>Ratings and reviews</h2>{reviews.length === 0 ? <p className="muted">No reviews yet.</p> : reviews.map((review: any, i) => <div className="problem-row" key={review.id || i}><div><b>{review.rating}/5</b><p>{review.review || 'No written review.'}</p></div><small className="muted">{review.created_at ? new Date(review.created_at).toLocaleDateString() : ''}</small></div>)}</div>
  </PortalShell>;
}
