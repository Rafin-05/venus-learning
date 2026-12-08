'use client';
import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { api, post } from '../lib/api';
import VenusModal from './VenusModal';
import ResultPopup, { type ResultPopupResult } from './ResultPopup';

export type ExamQuestion = {
  id?: number;
  question: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: string;
};

export type ExamQuizItem = {
  id: number;
  course: number;
  unit?: number | null;
  lesson?: number | null;
  title: string;
  is_final: boolean;
  monitor_exam?: boolean | null;
  is_monitored?: boolean;
  require_fullscreen?: boolean;
  pass_percentage: number;
  time_limit_minutes?: number | null;
  attempts_allowed?: number | null;
  shuffle_questions?: boolean;
  shuffle_options?: boolean;
  show_answers?: 'immediate' | 'after_review' | 'never';
  questions: ExamQuestion[];
};

export type ExamFormState = {
  title: string;
  unit: string;
  lesson: string;
  is_final: boolean;
  monitor_exam: boolean;
  require_fullscreen: boolean;
  pass_percentage: number;
  time_limit_minutes: string;
  attempts_allowed: string;
  shuffle_questions: boolean;
  shuffle_options: boolean;
  show_answers: 'immediate' | 'after_review' | 'never';
};

export const blankExamQuestion = (): ExamQuestion => ({
  question: '',
  option_a: '',
  option_b: '',
  option_c: '',
  option_d: '',
  correct_answer: 'a',
});

export const defaultExamForm = (isFinal: boolean): ExamFormState => ({
  title: isFinal ? 'Final Exam' : '',
  unit: '',
  lesson: '',
  is_final: isFinal,
  monitor_exam: isFinal,
  require_fullscreen: isFinal,
  pass_percentage: 70,
  time_limit_minutes: isFinal ? '45' : '',
  attempts_allowed: isFinal ? '2' : '',
  shuffle_questions: isFinal,
  shuffle_options: false,
  show_answers: 'after_review',
});

export function examSummaryMeta(q: ExamQuizItem): string {
  const monitored = q.is_monitored ?? (q.monitor_exam === null || q.monitor_exam === undefined ? q.is_final : q.monitor_exam);
  const parts = [
    `${q.questions?.length || 0} question(s)`,
    `pass ${q.pass_percentage}%`,
    q.time_limit_minutes ? `${q.time_limit_minutes} min limit` : 'untimed',
    q.attempts_allowed ? `${q.attempts_allowed} attempt(s)` : 'unlimited attempts',
    monitored ? (q.require_fullscreen ? 'camera & AI monitored · fullscreen' : 'camera & AI monitored') : 'unmonitored',
  ];
  if (q.is_final) parts.push('gates certificate');
  return parts.join(' · ');
}

export function ExamSettingsFields({
  form,
  setForm,
  existingFinal,
  lessons,
  units,
  showFinalToggle = true,
  idPrefix = 'exam',
}: {
  form: ExamFormState;
  setForm: (next: ExamFormState) => void;
  existingFinal?: ExamQuizItem;
  lessons?: { id: number; title: string; unit?: number }[];
  units?: { id: number; title: string }[];
  showFinalToggle?: boolean;
  idPrefix?: string;
}) {
  const toggleFinal = (checked: boolean) => {
    setForm({
      ...form,
      is_final: checked,
      unit: checked ? '' : form.unit,
      lesson: checked ? '' : form.lesson,
      monitor_exam: checked ? true : form.monitor_exam,
      require_fullscreen: checked ? true : form.require_fullscreen,
    });
  };

  return (
    <>
      {showFinalToggle && (
        <div className="field">
          <label htmlFor={`${idPrefix}-is-final`}>
            <input
              id={`${idPrefix}-is-final`}
              type="checkbox"
              checked={form.is_final}
              disabled={!!existingFinal}
              onChange={e => toggleFinal(e.target.checked)}
            />{' '}
            <b>Course Final Exam</b> (sits after all required lessons and gates the course certificate)
          </label>
          {existingFinal && (
            <small className="muted">
              This course already has a final exam (“{existingFinal.title}”). Edit or unmark it first to replace it.
            </small>
          )}
        </div>
      )}

      {!form.is_final && units && (
        <div className="field">
          <label htmlFor={`${idPrefix}-unit`}>Unit for this quiz</label>
          <select
            id={`${idPrefix}-unit`}
            value={form.unit}
            onChange={e => setForm({ ...form, unit: e.target.value, lesson: '' })}
          >
            <option value="">Choose the unit this quiz belongs to</option>
            {units.map(u => (
              <option key={u.id} value={u.id}>
                {u.title}
              </option>
            ))}
          </select>
          <small className="muted">Regular quizzes live inside a unit. Only the final exam belongs to the whole course.</small>
        </div>
      )}

      {!form.is_final && lessons && (
        <div className="field">
          <label htmlFor={`${idPrefix}-lesson`}>Link to a lesson in this unit (optional)</label>
          <select
            id={`${idPrefix}-lesson`}
            value={form.lesson}
            onChange={e => setForm({ ...form, lesson: e.target.value })}
          >
            <option value="">Whole unit quiz (no specific lesson)</option>
            {lessons.filter(l => !form.unit || !l.unit || String(l.unit) === form.unit).map(l => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="form-grid">
        <div className="field">
          <label htmlFor={`${idPrefix}-pass`}>Pass mark (%) *</label>
          <input
            id={`${idPrefix}-pass`}
            type="number"
            min="1"
            max="100"
            required
            value={form.pass_percentage}
            onChange={e => setForm({ ...form, pass_percentage: Number(e.target.value) })}
          />
        </div>
        <div className="field">
          <label htmlFor={`${idPrefix}-time`}>Time limit (minutes, blank = untimed)</label>
          <input
            id={`${idPrefix}-time`}
            type="number"
            min="1"
            max="600"
            placeholder="e.g. 45"
            value={form.time_limit_minutes}
            onChange={e => setForm({ ...form, time_limit_minutes: e.target.value })}
          />
        </div>
      </div>

      <div className="form-grid">
        <div className="field">
          <label htmlFor={`${idPrefix}-attempts`}>Maximum attempts (blank = unlimited)</label>
          <input
            id={`${idPrefix}-attempts`}
            type="number"
            min="1"
            max="100"
            placeholder="e.g. 2"
            value={form.attempts_allowed}
            onChange={e => setForm({ ...form, attempts_allowed: e.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor={`${idPrefix}-show-answers`}>Answer key feedback</label>
          <select
            id={`${idPrefix}-show-answers`}
            value={form.show_answers}
            onChange={e =>
              setForm({
                ...form,
                show_answers: e.target.value as 'immediate' | 'after_review' | 'never',
              })
            }
          >
            <option value="after_review">After instructor review</option>
            <option value="immediate">Immediately after submission</option>
            <option value="never">Never show answer key</option>
          </select>
        </div>
      </div>

      <div className="form-grid">
        <div className="field">
          <label htmlFor={`${idPrefix}-shuffle-q`}>
            <input
              id={`${idPrefix}-shuffle-q`}
              type="checkbox"
              checked={form.shuffle_questions}
              onChange={e => setForm({ ...form, shuffle_questions: e.target.checked })}
            />{' '}
            Shuffle question order for each attempt
          </label>
        </div>
        <div className="field">
          <label htmlFor={`${idPrefix}-shuffle-opt`}>
            <input
              id={`${idPrefix}-shuffle-opt`}
              type="checkbox"
              checked={form.shuffle_options}
              onChange={e => setForm({ ...form, shuffle_options: e.target.checked })}
            />{' '}
            Shuffle answer choices (A–D)
          </label>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 12, marginBottom: 16 }}>
        <div className="panel-head" style={{ marginBottom: 8 }}>
          <div>
            <h3 style={{ margin: 0 }}>Exam monitoring (Camera &amp; AI proctoring)</h3>
            <small className="muted">
              Privacy-preserving monitoring: no video or audio is ever recorded or stored — only alert events and a risk score for instructor review.
            </small>
          </div>
          <span className={`tag ${form.monitor_exam ? 't-ok' : ''}`}>
            {form.monitor_exam ? 'Monitoring ON' : 'Monitoring OFF'}
          </span>
        </div>

        <div className="field">
          <label htmlFor={`${idPrefix}-monitor`}>
            <input
              id={`${idPrefix}-monitor`}
              type="checkbox"
              checked={form.monitor_exam}
              onChange={e =>
                setForm({
                  ...form,
                  monitor_exam: e.target.checked,
                  require_fullscreen: e.target.checked ? form.require_fullscreen : false,
                })
              }
            />{' '}
            <b>Require camera &amp; AI exam monitoring</b> (learners take this exam on the monitored proctoring screen)
          </label>
        </div>

        {form.monitor_exam && (
          <>
            <div className="field">
              <label htmlFor={`${idPrefix}-fullscreen`}>
                <input
                  id={`${idPrefix}-fullscreen`}
                  type="checkbox"
                  checked={form.require_fullscreen}
                  onChange={e => setForm({ ...form, require_fullscreen: e.target.checked })}
                />{' '}
                Require fullscreen mode during the exam (logs fullscreen-exit alerts if left)
              </label>
            </div>
            <ul className="muted" style={{ margin: '8px 0 0', paddingLeft: 20, fontSize: 13 }}>
              <li><b>Camera &amp; face presence</b>: locks exam questions until camera consent &amp; feed are active; flags missing or multiple faces.</li>
              <li><b>Gaze / looking-away detection</b>: on-device MediaPipe landmark tracking flags sustained look-away (&gt;5 seconds).</li>
              <li><b>Tab &amp; focus guard</b>: records alerts if the learner switches tabs or minimizes the browser window.</li>
              <li><b>Clipboard block</b>: blocks copy, cut, and paste shortcuts during the exam and logs attempts.</li>
            </ul>
          </>
        )}
      </div>
    </>
  );
}

type PanelProps = {
  courseId: number;
  quizzes: ExamQuizItem[];
  lessons?: { id: number; title: string; unit?: number }[];
  units?: { id: number; title: string }[];
  onReload: () => Promise<void> | void;
  /** Optional external trigger (e.g., when instructor picks "Final exam" in a unit dropdown). */
  openRequest?: { kind: 'final' | 'quiz'; seq: number; unitId?: number; quizId?: number } | null;
};

export default function CourseExamPanel({
  courseId,
  quizzes,
  lessons = [],
  units = [],
  onReload,
  openRequest,
}: PanelProps) {
  const [mode, setMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<ExamFormState>(defaultExamForm(true));
  const [questions, setQuestions] = useState<ExamQuestion[]>([blankExamQuestion()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  // Result of the last quiz / final exam save, shown in a small popup
  // that disappears on its own — no scrolling to check whether it saved.
  const [result, setResult] = useState<ResultPopupResult | null>(null);

  const finalExam = quizzes.find(q => q.is_final);
  const conflictFinal = quizzes.find(q => q.is_final && q.id !== editingId);
  // Title of the quiz / final exam form, shown in the popup heading.
  const formTitle = mode === 'edit'
    ? form.is_final
      ? 'Edit final exam & monitoring'
      : 'Edit quiz'
    : form.is_final
      ? 'Create final exam with exam monitoring'
      : 'Create unit quiz';

  function closeForm() {
    setMode('closed');
    setEditingId(null);
  }

  function openCreate(isFinal: boolean, unitId?: number) {
    setError('');
    setNotice('');
    if (isFinal && finalExam) {
      openEdit(finalExam);
      return;
    }
    setEditingId(null);
    setForm({ ...defaultExamForm(isFinal), unit: !isFinal && unitId ? String(unitId) : '' });
    setQuestions([blankExamQuestion()]);
    setMode('create');
  }

  function openEdit(q: ExamQuizItem) {
    const monitored =
      q.is_monitored ??
      (q.monitor_exam === null || q.monitor_exam === undefined ? q.is_final : q.monitor_exam);
    setError('');
    setNotice('');
    setEditingId(q.id);
    setForm({
      title: q.title,
      unit: q.unit ? String(q.unit) : '',
      lesson: q.lesson ? String(q.lesson) : '',
      is_final: q.is_final,
      monitor_exam: monitored,
      require_fullscreen: Boolean(q.require_fullscreen),
      pass_percentage: q.pass_percentage ?? 70,
      time_limit_minutes: q.time_limit_minutes ? String(q.time_limit_minutes) : '',
      attempts_allowed: q.attempts_allowed ? String(q.attempts_allowed) : '',
      shuffle_questions: Boolean(q.shuffle_questions),
      shuffle_options: Boolean(q.shuffle_options),
      show_answers: q.show_answers || 'after_review',
    });
    setQuestions(
      q.questions?.length
        ? q.questions.map(item => ({
            question: item.question || '',
            option_a: item.option_a || '',
            option_b: item.option_b || '',
            option_c: item.option_c || '',
            option_d: item.option_d || '',
            correct_answer: item.correct_answer || 'a',
          }))
        : [blankExamQuestion()],
    );
    setMode('edit');
  }

  useEffect(() => {
    if (!openRequest) return;
    const requestedQuiz = openRequest.quizId ? quizzes.find(q => q.id === openRequest.quizId) : undefined;
    if (requestedQuiz) openEdit(requestedQuiz);
    else openCreate(openRequest.kind === 'final', openRequest.unitId);
    // No scrolling: the form opens in a centred popup in the middle
    // of the screen, so it is already in view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openRequest?.seq]);

  // Failure popup for a quiz / final exam save: title names the
  // item and the action, message is the real reason — never invented.
  function failSave(message: string) {
    const wasEdit = mode === 'edit';
    setResult({
      kind: 'error',
      title: form.is_final
        ? wasEdit ? 'Failed to update final exam' : 'Failed to add final exam'
        : wasEdit ? 'Failed to update quiz' : 'Failed to add quiz',
      message,
    });
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!form.title.trim()) {
      failSave(form.is_final ? 'Final exam title is required.' : 'Quiz title is required.');
      return;
    }
    if (form.pass_percentage < 1 || form.pass_percentage > 100) {
      failSave('Pass mark must be between 1 and 100.');
      return;
    }
    if (form.time_limit_minutes !== '' && (Number(form.time_limit_minutes) < 1 || Number(form.time_limit_minutes) > 600)) {
      failSave('Time limit must be between 1 and 600 minutes.');
      return;
    }
    if (form.attempts_allowed !== '' && (Number(form.attempts_allowed) < 1 || Number(form.attempts_allowed) > 100)) {
      failSave('Maximum attempts must be between 1 and 100.');
      return;
    }
    if (form.is_final && conflictFinal) {
      failSave(`This course already has a final exam (“${conflictFinal.title}”).`);
      return;
    }
    const invalidQuestion = questions.some(q => {
      const opts: Record<string, string> = {
        a: q.option_a,
        b: q.option_b,
        c: q.option_c,
        d: q.option_d,
      };
      return !q.question.trim() || !q.option_a.trim() || !q.option_b.trim() || !opts[q.correct_answer]?.trim();
    });
    if (invalidQuestion) {
      failSave('Every question requires question text, options A and B, and a correct answer pointing to a non-empty option.');
      return;
    }

    setBusy(true);
    try {
      const payload = {
        course: courseId,
        unit: !form.is_final && form.unit ? Number(form.unit) : null,
        lesson: !form.is_final && form.lesson ? Number(form.lesson) : null,
        title: form.title.trim(),
        is_final: form.is_final,
        monitor_exam: form.monitor_exam,
        require_fullscreen: form.monitor_exam ? form.require_fullscreen : false,
        pass_percentage: Number(form.pass_percentage),
        time_limit_minutes: form.time_limit_minutes === '' ? null : Number(form.time_limit_minutes),
        attempts_allowed: form.attempts_allowed === '' ? null : Number(form.attempts_allowed),
        shuffle_questions: form.shuffle_questions,
        shuffle_options: form.shuffle_options,
        show_answers: form.show_answers,
        questions: questions.map(q => ({
          question: q.question.trim(),
          option_a: q.option_a.trim(),
          option_b: q.option_b.trim(),
          option_c: (q.option_c || '').trim(),
          option_d: (q.option_d || '').trim(),
          correct_answer: q.correct_answer,
        })),
      };
      const wasEdit = mode === 'edit';
      const wasFinal = form.is_final;
      const monitored = form.monitor_exam;
      if (wasEdit && editingId) {
        await api(`/quizzes/${editingId}/`, { method: 'PATCH', body: JSON.stringify(payload) });
      } else {
        await post('/quizzes/', payload);
      }
      // The add-form popup closes first and the success popup replaces
      // it, then disappears on its own after 3 seconds.
      setMode('closed');
      setEditingId(null);
      await onReload();
      setResult({
        kind: 'success',
        title: wasFinal
          ? wasEdit ? 'Final exam updated successfully' : 'Final exam added successfully'
          : wasEdit ? 'Quiz updated successfully' : 'Quiz added successfully',
        message: wasFinal && monitored
          ? 'Camera & AI exam monitoring is enabled.'
          : wasFinal
            ? 'It is now listed as the course final exam.'
            : 'It is now listed in the course builder.',
      });
    } catch (err) {
      // The form stays open underneath the failure popup, with the real
      // server error, so the instructor can fix it once it disappears.
      failSave(err instanceof Error ? err.message : 'Unable to save exam.');
    } finally {
      setBusy(false);
    }
  }

  async function removeQuiz(q: ExamQuizItem) {
    if (!window.confirm(`Delete “${q.title}”? This cannot be undone.`)) return;
    setBusy(true);
    setError('');
    try {
      await api(`/quizzes/${q.id}/`, { method: 'DELETE' });
      if (editingId === q.id) {
        setMode('closed');
        setEditingId(null);
      }
      setNotice(`Deleted “${q.title}”.`);
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete exam.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div id="course-final-exam-panel" className="panel">
      <div className="panel-head" style={{ flexWrap: 'wrap' }}>
        <div>
          <h2>Course final exam</h2>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            One final exam for the whole course, after all units. Regular quizzes are added inside their unit above.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {!finalExam ? (
            <button type="button" className="btn btn-primary" onClick={() => openCreate(true)}>
              + Create final exam (Monitored)
            </button>
          ) : (
            <button type="button" className="btn btn-soft" onClick={() => openEdit(finalExam)}>
              Edit final exam
            </button>
          )}
          <Link className="btn btn-soft" href="/instructor/proctoring">
            Exam monitoring logs →
          </Link>
        </div>
      </div>

      {error && <div className="form-error" role="alert">{error}</div>}
      {notice && <p className="success" role="status">{notice}</p>}

      {!finalExam && mode === 'closed' && (
        <p className="muted">
          No final exam yet. This course can have one final exam in total; add it here when the units are ready.
        </p>
      )}

      {quizzes.filter(q => q.is_final || !q.unit).map(q => {
        const monitored =
          q.is_monitored ??
          (q.monitor_exam === null || q.monitor_exam === undefined ? q.is_final : q.monitor_exam);
        return (
          <div className="problem-row" key={q.id}>
            <div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <span className={`tag ${q.is_final ? 't-ok' : ''}`}>
                  {q.is_final ? 'Final Exam' : 'Quiz'}
                </span>
                {monitored && <span className="tag">Camera &amp; AI monitored</span>}
                <b>{q.title}</b>
              </div>
              <small className="muted">{examSummaryMeta(q)}</small>
            </div>
            <span style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-soft" onClick={() => openEdit(q)}>
                Edit
              </button>
              <button type="button" className="btn btn-soft" disabled={busy} onClick={() => void removeQuiz(q)}>
                Delete
              </button>
            </span>
          </div>
        );
      })}

      {/* Add / edit quiz and final exam open in a centred popup in the
          middle of the screen, not inline inside this panel. */}
      {mode !== 'closed' && (
        <VenusModal open title={formTitle} onClose={closeForm}>
          <form onSubmit={save}>
            <h3 style={{ paddingRight: 40 }}>{formTitle}</h3>

            <div className="field">
              <label htmlFor="course-exam-title">{form.is_final ? 'Final exam title *' : 'Quiz title *'}</label>
              <input
                id="course-exam-title"
                required
                value={form.title}
                onChange={e => setForm({ ...form, title: e.target.value })}
                placeholder={form.is_final ? 'e.g. Final Exam — Python Foundations' : 'e.g. Module 1 Quiz'}
              />
            </div>

            <ExamSettingsFields
              form={form}
              setForm={setForm}
              existingFinal={conflictFinal}
              lessons={lessons}
              units={units}
              idPrefix="course-exam"
            />

            <h4>Questions ({questions.length})</h4>
            {questions.map((q, i) => (
              <fieldset key={i} className="panel" style={{ marginBottom: 12 }}>
                <legend>Question {i + 1}</legend>
                <div className="field">
                  <label htmlFor={`ce-q-${i}`}>Question text *</label>
                  <textarea
                    id={`ce-q-${i}`}
                    required
                    rows={2}
                    value={q.question}
                    onChange={e =>
                      setQuestions(questions.map((item, idx) => (idx === i ? { ...item, question: e.target.value } : item)))
                    }
                  />
                </div>
                <div className="form-grid">
                  {(['a', 'b', 'c', 'd'] as const).map(key => (
                    <div className="field" key={key}>
                      <label htmlFor={`ce-opt-${i}-${key}`}>
                        Option {key.toUpperCase()}
                        {key === 'c' || key === 'd' ? ' (optional)' : ' *'}
                      </label>
                      <input
                        id={`ce-opt-${i}-${key}`}
                        required={key === 'a' || key === 'b'}
                        value={q[`option_${key}`]}
                        onChange={e =>
                          setQuestions(
                            questions.map((item, idx) =>
                              idx === i ? { ...item, [`option_${key}`]: e.target.value } : item,
                            ),
                          )
                        }
                      />
                    </div>
                  ))}
                </div>
                <div className="field">
                  <label htmlFor={`ce-ans-${i}`}>Correct answer *</label>
                  <select
                    id={`ce-ans-${i}`}
                    value={q.correct_answer}
                    onChange={e =>
                      setQuestions(
                        questions.map((item, idx) => (idx === i ? { ...item, correct_answer: e.target.value } : item)),
                      )
                    }
                  >
                    <option value="a">Option A</option>
                    <option value="b">Option B</option>
                    <option value="c">Option C</option>
                    <option value="d">Option D</option>
                  </select>
                </div>
                {questions.length > 1 && (
                  <button
                    type="button"
                    className="btn btn-soft"
                    onClick={() => setQuestions(questions.filter((_, idx) => idx !== i))}
                  >
                    Remove question
                  </button>
                )}
              </fieldset>
            ))}

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
              <button
                type="button"
                className="btn btn-soft"
                onClick={() => setQuestions([...questions, blankExamQuestion()])}
              >
                + Add question
              </button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy
                  ? 'Saving…'
                  : mode === 'edit'
                    ? 'Save changes'
                    : form.is_final
                      ? 'Save final exam'
                      : 'Save quiz'}
              </button>
              <button type="button" className="btn btn-soft" onClick={closeForm}>
                Cancel
              </button>
            </div>
          </form>
        </VenusModal>
      )}

      {/* Quiz / final exam save result: a small popup that disappears on its own. */}
      <ResultPopup result={result} onClose={() => setResult(null)} />
    </div>
  );
}
