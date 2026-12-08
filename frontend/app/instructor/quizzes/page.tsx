'use client';
import VenusLoading from '../../../components/VenusLoading';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import PortalShell from '../../../components/PortalShell';
import {
  ExamSettingsFields,
  blankExamQuestion,
  defaultExamForm,
  examSummaryMeta,
  type ExamFormState,
  type ExamQuestion,
  type ExamQuizItem,
} from '../../../components/CourseExamPanel';
import { api, list, post } from '../../../lib/api';

type Course = { id: number; title: string };

export function QuizManager({ role = 'Instructor' }: { role?: 'Instructor' | 'Admin' }) {
  const [quizzes, setQuizzes] = useState<ExamQuizItem[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseId, setCourseId] = useState('');
  const [form, setForm] = useState<ExamFormState>(defaultExamForm(false));
  const [lessons, setLessons] = useState<{ id: number; title: string; unit?: number }[]>([]);
  const [units, setUnits] = useState<{ id: number; title: string }[]>([]);
  const [questions, setQuestions] = useState<ExamQuestion[]>([blankExamQuestion()]);
  const [editing, setEditing] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const existingFinal = courseId
    ? quizzes.find(q => q.is_final && String(q.course) === courseId && q.id !== editing)
    : undefined;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const coursePath = role === 'Admin' ? '/staff/courses/' : '/courses/?mine=1';
      const [q, c] = await Promise.all([api('/quizzes/'), api(coursePath)]);
      setQuizzes(list(q));
      setCourses(list(c));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load quizzes.');
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!courseId) {
      setLessons([]);
      setUnits([]);
      return;
    }
    let active = true;
    Promise.all([api(`/lessons/?course=${courseId}`), api<any>(`/courses/${courseId}/curriculum/`)])
      .then(([x, curr]) => {
        if (!active) return;
        setLessons(list(x).map((l: any) => ({ id: l.id, title: l.title, unit: l.unit })));
        setUnits((curr.units || []).map((u: any) => ({ id: u.id, title: u.title })));
      })
      .catch(() => {
        if (active) { setLessons([]); setUnits([]); }
      });
    return () => {
      active = false;
    };
  }, [courseId]);

  function reset(isFinal = false) {
    setEditing(null);
    setError('');
    setNotice('');
    setForm(defaultExamForm(isFinal));
    setQuestions([blankExamQuestion()]);
  }

  function edit(q: ExamQuizItem) {
    const monitored =
      q.is_monitored ??
      (q.monitor_exam === null || q.monitor_exam === undefined ? q.is_final : q.monitor_exam);
    setEditing(q.id);
    setError('');
    setNotice('');
    setCourseId(String(q.course));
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
      q.questions.length
        ? q.questions.map(x => ({
            question: x.question || '',
            option_a: x.option_a || '',
            option_b: x.option_b || '',
            option_c: x.option_c || '',
            option_d: x.option_d || '',
            correct_answer: x.correct_answer || 'a',
          }))
        : [blankExamQuestion()],
    );
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (
      !form.title.trim() ||
      !courseId ||
      questions.some(q => {
        const options: Record<string, string> = {
          a: q.option_a,
          b: q.option_b,
          c: q.option_c,
          d: q.option_d,
        };
        return (
          !q.question.trim() ||
          !q.option_a.trim() ||
          !q.option_b.trim() ||
          !(options[q.correct_answer] || '').trim()
        );
      })
    ) {
      setError(
        'Title, course, question text, options A and B, and a correct answer pointing to a filled-in option are required.',
      );
      return;
    }
    if (form.pass_percentage < 1 || form.pass_percentage > 100) {
      setError('Pass percentage must be between 1 and 100.');
      return;
    }
    if (form.is_final && existingFinal) {
      setError(
        `This course already has a final exam (“${existingFinal.title}”). Unmark or edit it first.`,
      );
      return;
    }
    setBusy(true);
    try {
      const body = {
        title: form.title.trim(),
        course: Number(courseId),
        unit: !form.is_final && form.unit ? Number(form.unit) : null,
        lesson: !form.is_final && form.lesson ? Number(form.lesson) : null,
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
      if (editing) await api(`/quizzes/${editing}/`, { method: 'PATCH', body: JSON.stringify(body) });
      else await post('/quizzes/', body);
      setNotice(form.is_final ? 'Final exam saved.' : 'Quiz saved.');
      reset(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save quiz.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    if (!window.confirm('Delete this quiz and its questions?')) return;
    setBusy(true);
    try {
      await api(`/quizzes/${id}/`, { method: 'DELETE' });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to delete quiz.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <PortalShell title="Quiz & final exam manager" role={role}>
      <div className="panel">
        <div className="panel-head" style={{ flexWrap: 'wrap' }}>
          <div>
            <h2>Quizzes &amp; Final Exams</h2>
            <p className="muted">
              Create unit quizzes or course Final Exams with camera &amp; AI exam monitoring, time limits, attempt limits, and question randomization.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={() => reset(true)}>
              + New final exam (Monitored)
            </button>
            <button type="button" className="btn btn-soft" onClick={() => reset(false)}>
              + New quiz
            </button>
          </div>
        </div>
        {error && <div className="form-error" role="alert">{error}</div>}
        {notice && <p className="success" role="status">{notice}</p>}
        {loading ? (
          <VenusLoading label="Loading quizzes…"/>
        ) : quizzes.length === 0 ? (
          <p className="muted">No quizzes or final exams yet.</p>
        ) : (
          quizzes.map(q => {
            const monitored =
              q.is_monitored ??
              (q.monitor_exam === null || q.monitor_exam === undefined ? q.is_final : q.monitor_exam);
            const courseName = courses.find(c => c.id === q.course)?.title || `Course #${q.course}`;
            return (
              <div className="problem-row" key={q.id}>
                <div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span className={`tag ${q.is_final ? 't-ok' : ''}`}>
                      {q.is_final ? 'Final Exam' : 'Quiz'}
                    </span>
                    {monitored && <span className="tag">Camera &amp; AI monitored</span>}
                    <h3 style={{ margin: 0 }}>{q.title}</h3>
                  </div>
                  <small className="muted">
                    {courseName} · {examSummaryMeta(q)}
                  </small>
                </div>
                <span style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn btn-soft" onClick={() => edit(q)}>
                    Edit
                  </button>
                  <button type="button" className="btn btn-soft" onClick={() => void remove(q.id)}>
                    Delete
                  </button>
                </span>
              </div>
            );
          })
        )}
      </div>

      <div className="panel">
        <h2>
          {editing
            ? form.is_final
              ? 'Edit final exam'
              : 'Edit quiz'
            : form.is_final
              ? 'New final exam (with exam monitoring)'
              : 'New quiz'}
        </h2>
        <form onSubmit={save}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="quiz-course">Course *</label>
              <select
                id="quiz-course"
                required
                value={courseId}
                onChange={e => {
                  setCourseId(e.target.value);
                  setForm({ ...form, unit: '', lesson: '' });
                }}
              >
                <option value="">Choose a course</option>
                {courses.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="quiz-title">{form.is_final ? 'Final exam title *' : 'Quiz title *'}</label>
              <input
                id="quiz-title"
                required
                value={form.title}
                onChange={e => setForm({ ...form, title: e.target.value })}
              />
            </div>
          </div>

          <ExamSettingsFields
            form={form}
            setForm={setForm}
            existingFinal={existingFinal}
            lessons={courseId ? lessons : undefined}
                units={courseId ? units : undefined}
            idPrefix="qm"
          />

          {questions.map((q, i) => (
            <fieldset key={i} className="panel" style={{ marginBottom: 12 }}>
              <legend>Question {i + 1}</legend>
              <div className="field">
                <label htmlFor={`question-${i}`}>Question *</label>
                <textarea
                  id={`question-${i}`}
                  required
                  rows={2}
                  value={q.question}
                  onChange={e =>
                    setQuestions(questions.map((x, j) => (j === i ? { ...x, question: e.target.value } : x)))
                  }
                />
              </div>
              <div className="form-grid">
                {(['a', 'b', 'c', 'd'] as const).map(key => (
                  <div className="field" key={key}>
                    <label htmlFor={`option-${i}-${key}`}>
                      Option {key.toUpperCase()}
                      {key === 'c' || key === 'd' ? ' (optional)' : ' *'}
                    </label>
                    <input
                      id={`option-${i}-${key}`}
                      required={key === 'a' || key === 'b'}
                      value={q[`option_${key}`]}
                      onChange={e =>
                        setQuestions(
                          questions.map((x, j) => (j === i ? { ...x, [`option_${key}`]: e.target.value } : x)),
                        )
                      }
                    />
                  </div>
                ))}
              </div>
              <div className="field">
                <label htmlFor={`answer-${i}`}>Correct answer *</label>
                <select
                  id={`answer-${i}`}
                  value={q.correct_answer}
                  onChange={e =>
                    setQuestions(
                      questions.map((x, j) => (j === i ? { ...x, correct_answer: e.target.value } : x)),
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
                  onClick={() => setQuestions(questions.filter((_, j) => j !== i))}
                >
                  Remove question
                </button>
              )}
            </fieldset>
          ))}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-soft"
              onClick={() => setQuestions([...questions, blankExamQuestion()])}
            >
              + Add question
            </button>
            <button className="btn btn-primary" disabled={busy}>
              {busy
                ? 'Saving…'
                : editing
                  ? 'Save changes'
                  : form.is_final
                    ? 'Create final exam'
                    : 'Create quiz'}
            </button>
            {editing && (
              <button type="button" className="btn btn-soft" onClick={() => reset(false)}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>
    </PortalShell>
  );
}

export default function Quizzes() {
  return <QuizManager />;
}
