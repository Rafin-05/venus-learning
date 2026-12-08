'use client';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import PortalShell from '../../../../components/PortalShell';
import SuccessMessage from '../../../../components/SuccessMessage';
import AssetUpload from '../../../../components/AssetUpload';
import CourseExamPanel, { type ExamQuizItem } from '../../../../components/CourseExamPanel';
import { api, list, post } from '../../../../lib/api';

// Multi-page course creation.
//
// Step 1 — Course basics: thumbnail upload first, then title, description,
//   category (dropdown of every category in the platform, loaded from
//   GET /categories/ — an admin adds more at /admin/categories), and
//   free-or-paid (Paid is selectable; payment collection is still not
//   built, so paid courses cannot be enrolled in yet). "Next"
//   creates the course with the same POST /courses/ payload as before.
//   Nothing is sent to an admin here.
// Step 2 — Curriculum: one ordered sequence of blocks. The instructor
//   appends blocks in order with the buttons at the bottom of the list:
//   "Add unit", "Add quiz", "Add assignment", "Add coding exercise".
//   Clicking "Add unit" appends a unit after the last block; clicking
//   "Add quiz" appends a quiz after the last block — so Unit 1, then a
//   quiz, then Unit 2 is exactly the order they were added in. A unit
//   holds lessons only, and a lesson is only video or document —
//   nothing else. Assignments and coding exercises are top-level blocks
//   too (they are course-level items in the API — none has a unit
//   field — so they are listed in the sequence, not inside a unit).
//   Learners solve coding exercises on the Coding problems page.
//   The final exam is NOT in the sequence: it is separate and optional,
//   and lives only in its own "Final exam & exam monitoring" panel
//   below the units — the instructor adds one there only if the course
//   needs it, since not every course needs an exam.
// Final step — Submit for judge review: only after Step 2, POST
//   /courses/{id}/submit-review/ and land on the review-submitted
//   confirmation page. That call is the moment the course goes to an
//   admin as Pending — not before. (The status field itself reads
//   "draft" from creation; the review record, and the admin queue entry it
//   represents, are only created by this final call, which also requires
//   at least one unit and one lesson.)
type Category = { id: number; name: string };
type QuizItem = ExamQuizItem;
type AssignmentItem = { id: number; title: string; max_points: number; due_at?: string | null };
type ProblemItem = { id: number; title: string; statement: string; test_cases?: { input: string; output: string }[] };
type CurrLesson = { id: number; title: string; lesson_type: string; position: number; duration_seconds?: number | null; is_preview?: boolean; is_required?: boolean; provider_video_id?: string };
type CurrUnit = { id: number; title: string; position: number; lessons: CurrLesson[] };
type CreatedCourse = { id: number; title: string; status?: string };
type Block = { kind: 'unit' | 'quiz' | 'assignment' | 'problem'; id: number };

const blankLesson = () => ({ title: '', description: '', lesson_type: 'video', content: '', video_url: '', document_url: '', duration_seconds: '' as any, is_preview: false, is_required: true });
const blankProblem = () => ({ title: '', statement: '', input_format: '', output_format: '', testCasesText: '[{"input":"1 2","output":"3"}]' });

export default function NewCourse() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [f, setF] = useState({
    title: '', description: '', category: '', thumbnail: '',
    is_free: true, price: '0.00', enrollment_open: true,
  });
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesFailed, setCategoriesFailed] = useState(false);
  const [created, setCreated] = useState<CreatedCourse | null>(null);
  const [units, setUnits] = useState<CurrUnit[]>([]);
  const [quizzes, setQuizzes] = useState<QuizItem[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [problems, setProblems] = useState<ProblemItem[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  // Curriculum sequence: blocks in the order the instructor added them.
  // Units, quizzes, assignments and coding exercises all append at the
  // end, so Unit 1, then a quiz, then Unit 2 stays in exactly that order.
  // The final exam is NOT a block — it lives in its own panel below.
  const [blocks, setBlocks] = useState<Block[]>([]);
  // Which unit's lesson form is open (lessons live inside a unit only),
  // and which top-level form is open (assignment / coding exercise).
  const [lessonUnit, setLessonUnit] = useState<number | null>(null);
  const [topKind, setTopKind] = useState<'assignment' | 'problem' | ''>('');
  const [examOpenRequest, setExamOpenRequest] = useState<{ kind: 'final' | 'quiz'; seq: number } | null>(null);
  const [unitTitle, setUnitTitle] = useState('');
  const [lesson, setLesson] = useState<any>(blankLesson());
  const [asg, setAsg] = useState({ title: '', instructions: '', due_at: '', max_points: 100, rubric: '', accepted_types: 'both', is_required: false });
  const [prob, setProb] = useState(blankProblem());

  const existingFinal = quizzes.find(q => q.is_final);
  const allCurrLessons = units.flatMap(u => u.lessons.map(l => ({ id: l.id, title: `${u.title}: ${l.title}` })));
  const lessonCount = units.reduce((n, u) => n + u.lessons.length, 0);
  const canSubmit = units.length > 0 && lessonCount > 0;

  useEffect(() => {
    api('/categories/').then(d => setCategories(list(d) as Category[])).catch(() => setCategoriesFailed(true));
  }, []);

  const loadCurriculum = useCallback(async (courseId: number) => {
    try {
      const [curr, q, a, p] = await Promise.all([
        api<any>(`/courses/${courseId}/curriculum/`),
        api(`/quizzes/?course=${courseId}`),
        api(`/assignments/?course=${courseId}`),
        api(`/problems/?course=${courseId}`),
      ]);
      const nextUnits = (curr.units || []) as CurrUnit[];
      const nextQuizzes = list(q) as QuizItem[];
      const nextAssignments = list(a) as AssignmentItem[];
      const nextProblems = list(p) as ProblemItem[];
      setUnits(nextUnits);
      setQuizzes(nextQuizzes); setAssignments(nextAssignments); setProblems(nextProblems);
      // Reconcile the sequence with what the server now has: keep the
      // order the instructor built, drop anything deleted, and append
      // anything new at the end (the final exam is not a block).
      const valid = new Set([
        ...nextUnits.map(u => `unit:${u.id}`),
        ...nextQuizzes.filter(x => !x.is_final).map(x => `quiz:${x.id}`),
        ...nextAssignments.map(x => `assignment:${x.id}`),
        ...nextProblems.map(x => `problem:${x.id}`),
      ]);
      setBlocks(prev => {
        const kept = prev.filter(b => valid.has(`${b.kind}:${b.id}`));
        const have = new Set(kept.map(b => `${b.kind}:${b.id}`));
        const added: Block[] = [];
        for (const u of nextUnits) if (!have.has(`unit:${u.id}`)) added.push({ kind: 'unit', id: u.id });
        for (const x of nextQuizzes.filter(x => !x.is_final)) if (!have.has(`quiz:${x.id}`)) added.push({ kind: 'quiz', id: x.id });
        for (const x of nextAssignments) if (!have.has(`assignment:${x.id}`)) added.push({ kind: 'assignment', id: x.id });
        for (const x of nextProblems) if (!have.has(`problem:${x.id}`)) added.push({ kind: 'problem', id: x.id });
        return [...kept, ...added];
      });
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load the curriculum.'); }
  }, []);

  useEffect(() => { if (created) void loadCurriculum(created.id); }, [created, loadCurriculum]);

  // ---- Step 1: create the course, then move to Step 2 ----
  const createCourse = async (e: FormEvent) => {
    e.preventDefault();
    if (!f.title.trim() || !f.description.trim()) { setError('Title and description are required.'); return; }
    if (categories.length > 0 && !f.category) { setError('Choose a category.'); return; }
    if (!f.is_free && Number(f.price) <= 0) { setError('A paid course needs a price above 0.'); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      const body = {
        title: f.title.trim(), description: f.description.trim(),
        category: f.category.trim(),
        is_free: f.is_free, price: f.is_free ? '0.00' : f.price,
        enrollment_open: f.enrollment_open,
        thumbnail: f.thumbnail,
      };
      const c: any = await post('/courses/', body);
      setCreated({ id: c.id, title: c.title, status: c.status });
      setStep(2);
      setNotice(`Course “${c.title}” created. Now add units — nothing has been sent to an admin yet.`);
    } catch (x) { setError((x as Error).message); } finally { setBusy(false); }
  };

  // ---- Step 2: units ----
  const saveUnit = async (e: FormEvent) => {
    e.preventDefault();
    if (!created || !unitTitle.trim()) { setError('Unit title is required.'); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      await post('/units/', { course: created.id, title: unitTitle.trim(), position: units.length });
      setUnitTitle('');
      setNotice('Unit added. Add its lessons inside it, below.');
      await loadCurriculum(created.id);
    } catch (x) { setError((x as Error).message); } finally { setBusy(false); }
  };

  const removeUnit = async (id: number, title: string) => {
    if (!created || !window.confirm(`Delete the unit “${title}” and all its lessons? This cannot be undone.`)) return;
    setBusy(true);
    try { await api(`/units/${id}/`, { method: 'DELETE' }); if (lessonUnit === id) setLessonUnit(null); await loadCurriculum(created.id); }
    catch (x) { setError((x as Error).message); } finally { setBusy(false); }
  };

  // ---- Step 2: add buttons (each appends a block at the end) ----
  // "Add lesson" opens the lesson form inside a unit; the other three
  // are top-level — a quiz opens the quiz & monitoring panel, while an
  // assignment or a coding exercise opens its form under the buttons.
  const openLesson = (unitId: number) => {
    setError('');
    setLessonUnit(unitId);
    setLesson(blankLesson());
  };

  const openTop = (kind: 'assignment' | 'problem') => {
    setError('');
    setTopKind(kind);
    if (kind === 'problem') setProb(blankProblem());
  };

  const openQuiz = () => {
    setError('');
    setExamOpenRequest({ kind: 'quiz', seq: Date.now() });
  };

  const setLessonType = (lessonType: string) => {
    // Lessons are video or document only — nothing else. Switching type
    // clears the other type's fields, so a video URL never leaks into a
    // document lesson (or the other way round).
    if (lessonType !== 'video' && lessonType !== 'document') return;
    setLesson({ ...blankLesson(), title: lesson.title, description: lesson.description, lesson_type: lessonType });
  };

  const saveLesson = async (e: FormEvent) => {
    e.preventDefault();
    if (!created || lessonUnit === null) return;
    if (!lesson.title.trim()) { setError('Lesson title is required.'); return; }
    if (lesson.lesson_type === 'video' && !lesson.video_url.trim()) { setError('A video lesson needs a YouTube URL.'); return; }
    if (lesson.lesson_type === 'document' && !lesson.document_url.trim() && !lesson.content.trim()) { setError('A document lesson needs an uploaded file, a link, or text content.'); return; }
    const unit = units.find(u => u.id === lessonUnit);
    setBusy(true); setError(''); setNotice('');
    try {
      const body: any = {
        unit: lessonUnit, title: lesson.title.trim(), description: lesson.description.trim(),
        lesson_type: lesson.lesson_type, position: unit ? unit.lessons.length : 0,
        duration_seconds: lesson.duration_seconds === '' ? null : Number(lesson.duration_seconds),
        is_preview: lesson.is_preview, is_required: lesson.is_required,
        content: '', video_url: '', document_url: '',
      };
      if (lesson.lesson_type === 'video') body.video_url = lesson.video_url.trim();
      if (lesson.lesson_type === 'document') { body.document_url = lesson.document_url.trim(); body.content = lesson.content; }
      await post('/lessons/', body);
      setLesson(blankLesson());
      setNotice('Lesson added to this unit. Add another, or close the form with Done.');
      await loadCurriculum(created.id);
    } catch (x) { setError((x as Error).message); } finally { setBusy(false); }
  };

  const removeLesson = async (id: number, title: string) => {
    if (!created || !window.confirm(`Delete the lesson “${title}”? This cannot be undone.`)) return;
    setBusy(true);
    try { await api(`/lessons/${id}/`, { method: 'DELETE' }); await loadCurriculum(created.id); }
    catch (x) { setError((x as Error).message); } finally { setBusy(false); }
  };

  // ---- Step 2: assignment as a top-level block ----
  const saveContent = async (e: FormEvent) => {
    e.preventDefault();
    if (!created || topKind !== 'assignment') return;
    setError(''); setNotice('');
    if (!asg.title.trim() || !asg.instructions.trim()) { setError('Assignment title and instructions are required.'); return; }
    setBusy(true);
    try {
      await post('/assignments/', {
        course: created.id, title: asg.title.trim(), instructions: asg.instructions.trim(),
        due_at: asg.due_at || null, max_points: asg.max_points, rubric: asg.rubric.trim(),
        accepted_types: asg.accepted_types, is_required: asg.is_required,
      });
      setAsg({ title: '', instructions: '', due_at: '', max_points: 100, rubric: '', accepted_types: 'both', is_required: false });
      setNotice('Assignment added.');
      await loadCurriculum(created.id);
    } catch (x) { setError((x as Error).message); } finally { setBusy(false); }
  };

  // ---- Step 2: coding exercise as a top-level block ----
  // Exercises carry the course (migration 0025) but no unit — like
  // quizzes and assignments they are listed in the sequence below.
  // Learners solve them on the Coding problems page.
  const saveProblem = async (e: FormEvent) => {
    e.preventDefault();
    if (!created || topKind !== 'problem') return;
    setError(''); setNotice('');
    if (!prob.title.trim() || !prob.statement.trim()) { setError('Coding problem title and statement are required.'); return; }
    let testCases: any;
    try {
      testCases = JSON.parse(prob.testCasesText);
      if (!Array.isArray(testCases) || testCases.length < 1 || testCases.length > 20) throw new Error('Provide 1–20 test cases as a JSON array.');
      if (!testCases.every((x: any) => x && typeof x.input === 'string' && typeof x.output === 'string')) throw new Error('Each test case needs a string input and output.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Test cases must be valid JSON.'); return; }
    setBusy(true);
    try {
      await post('/problems/', {
        course: created.id, title: prob.title.trim(), statement: prob.statement.trim(),
        input_format: prob.input_format.trim(), output_format: prob.output_format.trim(),
        test_cases: testCases,
      });
      setProb(blankProblem());
      setNotice('Coding exercise added to this course. Learners solve it on the Coding problems page.');
      await loadCurriculum(created.id);
    } catch (x) { setError((x as Error).message); } finally { setBusy(false); }
  };

  const removeContent = async (kind: 'assignment' | 'problem', id: number) => {
    if (!created || !window.confirm(kind === 'problem' ? 'Delete this coding exercise? This cannot be undone.' : 'Delete this assignment? This cannot be undone.')) return;
    setBusy(true);
    try { await api(kind === 'problem' ? `/problems/${id}/` : `/assignments/${id}/`, { method: 'DELETE' }); await loadCurriculum(created.id); }
    catch (x) { setError((x as Error).message); } finally { setBusy(false); }
  };

  // ---- Final step: submit for judge review ----
  const submitReview = async () => {
    if (!created) return;
    if (!canSubmit) { setError('Add at least one unit and one lesson before submitting for review.'); return; }
    setBusy(true); setError('');
    try {
      await post(`/courses/${created.id}/submit-review/`, {});
      router.push(`/instructor/courses/${created.id}/review-submitted`);
    } catch (x) { setError((x as Error).message); } finally { setBusy(false); }
  };

  return <PortalShell title="Create course" role="Instructor">
    <div className="panel">
      <h2>{created ? `Course: ${created.title}` : 'New course'}</h2>
      <ol className="steps" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', listStyle: 'none', padding: 0, margin: '12px 0' }}>
        <li><button type="button" className="btn btn-soft" disabled={!created} onClick={() => setStep(1)}>{created ? '✓ ' : ''}Step 1 — Course basics</button></li>
        <li><button type="button" className="btn btn-soft" disabled={!created} onClick={() => setStep(2)}>{step === 2 ? '● ' : ''}Step 2 — Curriculum</button></li>
        <li><span className="btn btn-soft" aria-current={step === 2 ? 'step' : undefined}>Step 3 — Submit for review</span></li>
      </ol>
      {error && <div className="form-error" role="alert">{error}</div>}
      {notice && <SuccessMessage>{notice}</SuccessMessage>}

      {step === 1 && !created && <form onSubmit={createCourse}>
        <h3>Step 1 — Course basics</h3>
        <p className="muted">Start with the thumbnail, then the basics. The course is only created when you press Next — nothing is sent to an admin on this page.</p>
        <div className="field"><label>Thumbnail</label><AssetUpload purpose="thumbnail" onUploaded={url => setF({ ...f, thumbnail: url })} />
          {f.thumbnail && <img src={f.thumbnail} alt="Course thumbnail preview" style={{ width: '100%', maxWidth: 320, borderRadius: 12, marginTop: 8 }} />}
          <small className="muted">Upload an image file, or paste an image link below as a fallback.</small>
          <input type="url" placeholder="https://… (optional link fallback)" value={f.thumbnail} onChange={e => setF({ ...f, thumbnail: e.target.value })} />
        </div>
        <div className="field"><label htmlFor="title">Course title *</label><input id="title" required value={f.title} onChange={e => setF({ ...f, title: e.target.value })} /></div>
        <div className="field"><label htmlFor="description">Description *</label><textarea id="description" rows={5} required value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></div>
        <div className="field"><label htmlFor="category">Category *</label>
          {categories.length > 0 ? <select id="category" required value={f.category} onChange={e => setF({ ...f, category: e.target.value })}>
            <option value="">Choose a category</option>
            {categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
          </select> : <input id="category" value={f.category} onChange={e => setF({ ...f, category: e.target.value })} placeholder="Category" />}
          {categoriesFailed && <small className="muted">Could not load the category list — type the category instead, or ask an admin to add categories at /admin/categories.</small>}
          {!categoriesFailed && categories.length === 0 && <small className="muted">No categories yet — ask an admin to add some, or type one here.</small>}
        </div>
        <div className="field"><label htmlFor="paid">Will this course be paid or free?</label>
          <select id="paid" value={f.is_free ? 'free' : 'paid'} onChange={e => setF({ ...f, is_free: e.target.value === 'free' })}>
            <option value="free">Free</option><option value="paid">Paid</option>
          </select>
        </div>
        {!f.is_free && <div className="field"><label htmlFor="price">Price *</label><input id="price" type="number" min="0" step="0.01" required value={f.price} onChange={e => setF({ ...f, price: e.target.value })} /><small className="muted">Payment collection is not built yet — paid courses cannot be enrolled in until a payment method is added.</small></div>}
        <div className="field"><label><input type="checkbox" checked={f.enrollment_open} onChange={e => setF({ ...f, enrollment_open: e.target.checked })} /> Enrollment open</label></div>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Creating…' : 'Next: add units & lessons →'}</button>
      </form>}

      {step === 1 && created && <div>
        <h3>Step 1 — Course basics</h3>
        <p><b>{created.title}</b> — {f.category || 'No category'} · {f.is_free ? 'Free' : `Paid (${f.price})`}</p>
        <p className="muted">{f.description}</p>
        <p className="muted">Basics are edited on the course editor, not here — the create form is only shown before the course exists.</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-primary" onClick={() => setStep(2)}>Continue to Step 2 — Curriculum →</button>
          <a className="btn btn-soft" href={`/instructor/courses/${created.id}`}>Edit basics on the course editor</a>
        </div>
      </div>}

      {step === 2 && created && <>
        <h3>Step 2 — Curriculum &amp; Final Exam</h3>
        <p className="muted">Build the curriculum in order: add a unit, then a quiz, then another unit — each new block goes after the last one. A unit holds lessons only, and a lesson is video or document, nothing else. The final exam is separate and optional — add it in the panel below only if the course needs one, since not every course needs an exam.</p>

        {blocks.length === 0 && <p className="muted">Nothing yet. Add your first unit below to get started.</p>}
        {blocks.map(b => {
          if (b.kind === 'quiz') {
            const q = quizzes.find(x => x.id === b.id);
            if (!q) return null;
            return <div className="panel" key={`quiz-${q.id}`}><h3>Quiz: {q.title}</h3><p className="muted">Edit or delete it in the quiz &amp; monitoring panel below.</p></div>;
          }
          if (b.kind === 'assignment') {
            const a = assignments.find(x => x.id === b.id);
            if (!a) return null;
            return <div className="panel" key={`a-${a.id}`}><h3>Assignment: {a.title}</h3><p className="muted">{a.max_points} points{a.due_at ? ` · due ${new Date(a.due_at).toLocaleString()}` : ''}</p><button className="btn btn-soft" onClick={() => void removeContent('assignment', a.id)}>Delete</button></div>;
          }
          if (b.kind === 'problem') {
            const p = problems.find(x => x.id === b.id);
            if (!p) return null;
            return <div className="panel" key={`p-${p.id}`}><h3>Coding exercise: {p.title}</h3><p className="muted">{p.test_cases?.length ?? 0} test case(s) · learners solve it on the Coding problems page</p><button className="btn btn-soft" onClick={() => void removeContent('problem', p.id)}>Delete</button></div>;
          }
          const u = units.find(x => x.id === b.id);
          if (!u) return null;
          const unitNo = blocks.filter(x => x.kind === 'unit').findIndex(x => x.id === u.id) + 1;
          return <div className="panel" key={`unit-${u.id}`}>
          <h3>Unit {unitNo}: {u.title}</h3>
          {u.lessons.length === 0
            ? <p className="muted">No lessons in this unit yet — add one below.</p>
            : u.lessons.map(x => <div className="problem-row" key={x.id}><div><b>{x.position + 1}. {x.title}</b><small className="muted">{x.lesson_type}{x.duration_seconds ? ` · ${x.duration_seconds}s` : ''}{x.is_preview ? ' · free preview' : ''}{x.is_required === false ? ' · optional' : ''}{x.provider_video_id ? ` · YouTube ${x.provider_video_id}` : ''}</small></div><span><button className="btn btn-soft" onClick={() => void removeLesson(x.id, x.title)}>Delete</button></span></div>)}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
            <button className="btn btn-soft" onClick={() => openLesson(u.id)}>+ Add lesson</button>
            <button className="btn btn-soft" onClick={() => void removeUnit(u.id, u.title)}>Delete unit</button>
          </div>

          {lessonUnit === u.id && <form onSubmit={saveLesson}>
            <div className="field"><label htmlFor="lesson-title">Lesson title *</label><input id="lesson-title" required value={lesson.title} onChange={e => setLesson({ ...lesson, title: e.target.value })} /></div>
            <div className="field"><label htmlFor="lesson-type">Lesson type</label><select id="lesson-type" value={lesson.lesson_type} onChange={e => setLessonType(e.target.value)}><option value="video">Video</option><option value="document">Document</option></select></div>
            <div className="field"><label htmlFor="lesson-desc">Description</label><textarea id="lesson-desc" rows={2} value={lesson.description} onChange={e => setLesson({ ...lesson, description: e.target.value })} /></div>
            {lesson.lesson_type === 'video' && <>
              <div className="field"><label htmlFor="lesson-video">Video URL (YouTube) *</label><input id="lesson-video" type="url" required value={lesson.video_url} onChange={e => setLesson({ ...lesson, video_url: e.target.value })} /><small className="muted">The YouTube video ID is extracted and validated on the server.</small></div>
              <div className="field"><label htmlFor="lesson-duration">Duration (seconds)</label><input id="lesson-duration" type="number" min="0" value={lesson.duration_seconds} onChange={e => setLesson({ ...lesson, duration_seconds: e.target.value })} /></div>
            </>}
            {lesson.lesson_type === 'document' && <>
              <div className="field"><label>Document file</label><AssetUpload purpose="document" course={created.id} onUploaded={url => setLesson((x: any) => ({ ...x, document_url: url }))} />
                {lesson.document_url && <small className="muted">Uploaded: {lesson.document_url}</small>}
                <small className="muted">Or paste a document link below as a fallback.</small>
                <input type="url" placeholder="https://… (optional link fallback)" value={lesson.document_url} onChange={e => setLesson({ ...lesson, document_url: e.target.value })} />
              </div>
              <div className="field"><label htmlFor="lesson-content">Text content</label><textarea id="lesson-content" rows={4} value={lesson.content} onChange={e => setLesson({ ...lesson, content: e.target.value })} /></div>
            </>}
            <div className="field"><label><input type="checkbox" checked={lesson.is_preview} onChange={e => setLesson({ ...lesson, is_preview: e.target.checked })} /> Free preview</label></div>
            <div className="field"><label><input type="checkbox" checked={lesson.is_required} onChange={e => setLesson({ ...lesson, is_required: e.target.checked })} /> Required for course completion</label></div>
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Adding…' : 'Add lesson to this unit'}</button>{' '}
            <button type="button" className="btn btn-soft" onClick={() => setLessonUnit(null)}>Done</button>
          </form>}
        </div>;
        })}

        <div className="panel">
          <h3>Add to the curriculum</h3>
          <p className="muted">Each new block goes after the last one — Unit 1, then a quiz, then Unit 2 is exactly the order you add them in.</p>
          <form onSubmit={saveUnit} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'end' }}>
            <div className="field" style={{ flex: '1 1 240px', margin: 0 }}>
              <label htmlFor="unit-title">Unit title</label>
              <input id="unit-title" value={unitTitle} onChange={e => setUnitTitle(e.target.value)} placeholder="e.g. Getting started" />
            </div>
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Adding…' : 'Add unit'}</button>
            <button type="button" className="btn btn-soft" disabled={busy} onClick={openQuiz}>+ Add quiz</button>
            <button type="button" className="btn btn-soft" disabled={busy} onClick={() => openTop('assignment')}>+ Add assignment</button>
            <button type="button" className="btn btn-soft" disabled={busy} onClick={() => openTop('problem')}>+ Add coding exercise</button>
          </form>
        </div>

        {topKind === 'assignment' && <div className="panel">
          <h3>New assignment</h3>
          <form onSubmit={saveContent}>
            <div className="field"><label htmlFor="asg-title">Assignment title *</label><input id="asg-title" required value={asg.title} onChange={e => setAsg({ ...asg, title: e.target.value })} /></div>
            <div className="field"><label htmlFor="asg-inst">Instructions *</label><textarea id="asg-inst" rows={3} required value={asg.instructions} onChange={e => setAsg({ ...asg, instructions: e.target.value })} /></div>
            <div className="field"><label htmlFor="asg-due">Due date (optional)</label><input id="asg-due" type="datetime-local" value={asg.due_at} onChange={e => setAsg({ ...asg, due_at: e.target.value })} /></div>
            <div className="field"><label htmlFor="asg-points">Points</label><input id="asg-points" type="number" min="1" value={asg.max_points} onChange={e => setAsg({ ...asg, max_points: Number(e.target.value) })} /></div>
            <div className="field"><label htmlFor="asg-rubric">Rubric</label><textarea id="asg-rubric" rows={2} value={asg.rubric} onChange={e => setAsg({ ...asg, rubric: e.target.value })} /></div>
            <div className="field"><label htmlFor="asg-type">Accepted submission</label><select id="asg-type" value={asg.accepted_types} onChange={e => setAsg({ ...asg, accepted_types: e.target.value })}><option value="both">File or text</option><option value="file">File upload</option><option value="text">Text response</option></select></div>
            <div className="field"><label><input type="checkbox" checked={asg.is_required} onChange={e => setAsg({ ...asg, is_required: e.target.checked })} /> Required for course completion</label></div>
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Adding…' : 'Add assignment'}</button>{' '}
            <button type="button" className="btn btn-soft" onClick={() => setTopKind('')}>Done</button>
          </form>
        </div>}

        {topKind === 'problem' && <div className="panel">
          <h3>New coding exercise</h3>
          <form onSubmit={saveProblem}>
            <div className="field"><label htmlFor="prob-title">Exercise title *</label><input id="prob-title" required value={prob.title} onChange={e => setProb({ ...prob, title: e.target.value })} /></div>
            <div className="field"><label htmlFor="prob-statement">Problem statement *</label><textarea id="prob-statement" rows={3} required value={prob.statement} onChange={e => setProb({ ...prob, statement: e.target.value })} /></div>
            <div className="field"><label htmlFor="prob-input">Input format</label><input id="prob-input" value={prob.input_format} onChange={e => setProb({ ...prob, input_format: e.target.value })} placeholder="e.g. Two space-separated integers." /></div>
            <div className="field"><label htmlFor="prob-output">Output format</label><input id="prob-output" value={prob.output_format} onChange={e => setProb({ ...prob, output_format: e.target.value })} placeholder="e.g. One integer, the sum." /></div>
            <div className="field"><label htmlFor="prob-cases">Test cases (JSON) *</label><textarea id="prob-cases" rows={4} required value={prob.testCasesText} onChange={e => setProb({ ...prob, testCasesText: e.target.value })} /><small className="muted">A JSON array of 1–20 cases, each with a string input and output. Learners solve this on the Coding problems page with the code runner.</small></div>
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Adding…' : 'Add coding exercise'}</button>{' '}
            <button type="button" className="btn btn-soft" onClick={() => setTopKind('')}>Done</button>
          </form>
        </div>}

        <CourseExamPanel
          courseId={created.id}
          quizzes={quizzes}
          lessons={allCurrLessons}
          onReload={() => loadCurriculum(created.id)}
          openRequest={examOpenRequest}
        />

        <div className="panel">
          <h3>Step 3 — Submit for judge review</h3>
          <p className="muted">This is the only step that sends the course to a judge. Until you press it, the course is just your draft — learners cannot see it, and no judge review is opened.</p>
          <ul>
            <li>{units.length > 0 ? '✓' : '○'} At least one unit — {units.length} added</li>
            <li>{lessonCount > 0 ? '✓' : '○'} At least one lesson — {lessonCount} added</li>
            <li>{existingFinal ? '✓' : '○'} Final exam — {existingFinal ? `“${existingFinal.title}” (${(existingFinal.is_monitored ?? existingFinal.is_final) ? 'camera & AI monitored' : 'unmonitored'})` : 'not added (optional — configure above)'}</li>
          </ul>
          <p className="muted">Note: the course status has read “draft” since Step 1 — learners cannot see it, and it does not put it in front of an admin. Pressing Submit moves it to “pending” and creates the review record the admin queue works from; you will land on the confirmation page.</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-primary" disabled={busy || !canSubmit} onClick={submitReview}>Submit for judge review</button>
            <a className="btn btn-soft" href="/instructor/courses">Finish later — My courses</a>
            <a className="btn btn-soft" href={`/instructor/courses/${created.id}`}>Open full course editor</a>
          </div>
          {!canSubmit && <p className="muted" style={{ marginTop: 8 }}>Add at least one unit and one lesson first — the review endpoint requires both.</p>}
        </div>
      </>}
    </div>
  </PortalShell>;
}
