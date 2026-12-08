'use client';
import VenusLoading from '../../../../components/VenusLoading';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import ProctorMonitor, {RiskResultPopup, type MonitoringResult} from '../../../../components/ProctorMonitor';
import {all, api, post} from '../../../../lib/api';

/**
 * Proctored exam page. Supports all final-exam & quiz options:
 * - Camera & AI exam monitoring (ProctorMonitor, plus optional fullscreen enforcement)
 * - Optional time limit (countdown timer with automatic submission on expiry)
 * - Optional attempt limit (shows remaining attempts)
 * - Optional question & option shuffling (maps chosen option back to original key for server grading)
 * - Optional immediate answer review after submission
 */

type OptionKey = 'a' | 'b' | 'c' | 'd';
type Question = {id: number; question: string; option_a: string; option_b: string; option_c?: string; option_d?: string};
type Quiz = {
  id: number;
  course: number;
  title: string;
  is_final?: boolean;
  is_monitored?: boolean;
  require_fullscreen?: boolean;
  pass_percentage: number;
  time_limit_minutes?: number | null;
  attempts_allowed?: number | null;
  shuffle_questions?: boolean;
  shuffle_options?: boolean;
  show_answers?: 'immediate' | 'after_review' | 'never';
  questions: Question[];
};
type AnswerReviewItem = {question_id: number; selected: string; correct_answer: string; is_correct: boolean};
type Result = {passed: boolean; score: number; total: number; percentage: number | string; result_accepted?: boolean; risk_score?: number | null; chance_number?: number | null; monitoring?: MonitoringResult | null; answer_review?: AnswerReviewItem[]};

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function ProctoredExam() {
  const {id} = useParams<{id: string}>();
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [attemptCount, setAttemptCount] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [monitoring, setMonitoring] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showRiskPopup, setShowRiskPopup] = useState(false);
  const [monitorKey, setMonitorKey] = useState(0);
  const [error, setError] = useState('');
  const answersRef = useRef<Record<string, string>>({});
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    Promise.all([
      api<Quiz>(`/quizzes/${id}/`),
      all(`/quiz-attempts/?quiz=${id}`).catch(() => []),
    ])
      .then(([q, prevAttempts]) => {
        setQuiz(q);
        setAttemptCount(prevAttempts.length);
        if (q.time_limit_minutes && q.time_limit_minutes > 0) {
          setRemainingSeconds(q.time_limit_minutes * 60);
        }
      })
      .catch(err => setError(err instanceof Error ? err.message : 'Could not load this exam.'))
      .finally(() => setLoading(false));
  }, [id]);

  // Prepare display order once per loaded exam so radio clicks never re-shuffle.
  const displayQuestions = useMemo(() => {
    if (!quiz?.questions) return [];
    const ordered = quiz.shuffle_questions ? shuffleArray(quiz.questions) : quiz.questions;
    return ordered.map(q => {
      const rawOptions = (['a', 'b', 'c', 'd'] as OptionKey[])
        .map(key => ({key, text: q[`option_${key}`] || ''}))
        .filter(opt => Boolean(opt.text));
      return {
        ...q,
        displayOptions: quiz.shuffle_options ? shuffleArray(rawOptions) : rawOptions,
      };
    });
  }, [quiz]);

  const submitExam = useCallback(
    async (payloadAnswers: Record<string, string>) => {
      if (!quiz) return;
      setSaving(true);
      setError('');
      try {
        const value = await post<Result>(`/quizzes/${quiz.id}/submit/`, {answers: payloadAnswers});
        setResult(value);
        setAttemptCount(count => count + 1);
        setShowRiskPopup(Boolean(value.monitoring));
        setStopped(true);
        if (typeof document !== 'undefined' && document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => undefined);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not submit this exam.');
      } finally {
        setSaving(false);
      }
    },
    [quiz],
  );

  // Countdown timer while monitoring is active and the exam has a time limit.
  useEffect(() => {
    if (!monitoring || result || remainingSeconds === null) return;
    if (remainingSeconds <= 0) {
      if (!autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        void submitExam(answersRef.current);
      }
      return;
    }
    const timer = window.setInterval(() => {
      setRemainingSeconds(prev => (prev !== null ? Math.max(0, prev - 1) : null));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [monitoring, result, remainingSeconds, submitExam]);

  if (loading) return <main className="container section"><VenusLoading label="Loading exam…"/></main>;
  if (!quiz) {
    return (
      <main className="container section">
        <div className="panel"><h1>Exam not found</h1><p className="form-error">{error || 'This exam could not be loaded.'}</p><Link className="btn btn-primary" href="/my-learning">Back to My learning</Link></div>
      </main>
    );
  }

  const monitoredChanceLimit = Math.min(3, quiz.attempts_allowed || 3);
  const attemptsExhausted = attemptCount >= monitoredChanceLimit;
  const allAnswered = quiz.questions?.length > 0 && quiz.questions.every(q => answers[String(q.id)]);

  return (
    <main className="container section">
      <div className="page-title">
        <div>
          <div className="eyebrow">{quiz.is_final ? 'Monitored Final Exam' : 'Monitored Exam'}</div>
          <h1>{quiz.title}</h1>
          <p className="muted" style={{margin: '6px 0 0'}}>
            Pass mark: {quiz.pass_percentage}%
            {quiz.time_limit_minutes ? ` · Time limit: ${quiz.time_limit_minutes} min` : ' · No time limit'}
            {` · Monitored chances: ${attemptCount} / ${monitoredChanceLimit} used`}
            {quiz.require_fullscreen ? ' · Fullscreen required' : ''}
          </p>
        </div>
        {monitoring && !result && remainingSeconds !== null && (
          <div className={`tag ${remainingSeconds <= 60 ? 't-no' : 't-ok'}`} style={{fontSize: 15, padding: '8px 14px'}}>
            Time left: {formatClock(remainingSeconds)}
          </div>
        )}
      </div>

      {attemptsExhausted && !result ? (
        <div className="panel" role="alert">
          <h2>No attempts remaining</h2>
          <p className="muted">
            You have used all {monitoredChanceLimit} monitored chance(s) for this exam.
          </p>
          <Link className="btn btn-primary" href={`/learning/${quiz.course}`}>Back to the course</Link>
        </div>
      ) : (
        <>
          <ProctorMonitor
            key={monitorKey}
            quizId={quiz.id}
            requireFullscreen={Boolean(quiz.require_fullscreen)}
            stopped={stopped}
            onSessionChange={() => undefined}
            onMonitoringChange={(active, isBlocked) => { setMonitoring(active); setBlocked(isBlocked); }}
          />
          {blocked && (
            <div className="panel" role="alert">
              <h2>Answer the exam once your camera is on</h2>
              <p className="muted">The questions below unlock as soon as the camera check passes.</p>
            </div>
          )}
          {monitoring && !result && (
            <section className="panel quiz-panel" style={{padding: 24, marginTop: 28}}>
              <div className="panel-head">
                <div>
                  <h2>Questions ({displayQuestions.length})</h2>
                  <p className="muted" style={{margin: '4px 0 0'}}>
                    Pass mark: {quiz.pass_percentage}%. Answers are graded by the server. Monitoring stays on until you submit.
                  </p>
                </div>
                {remainingSeconds !== null && (
                  <b>{formatClock(remainingSeconds)} remaining</b>
                )}
              </div>
              {displayQuestions.map((question, idx) => (
                <fieldset key={question.id} style={{border: '1px solid #eadfe3', padding: 16, margin: '16px 0', borderRadius: 12}}>
                  <legend>{idx + 1}. {question.question}</legend>
                  {question.displayOptions.map((opt, optIdx) => (
                    <label key={opt.key} style={{display: 'block', margin: '10px 0'}}>
                      <input
                        type="radio"
                        name={`proctored-${quiz.id}-question-${question.id}`}
                        value={opt.key}
                        checked={answers[String(question.id)] === opt.key}
                        onChange={() => setAnswers(old => ({...old, [String(question.id)]: opt.key}))}
                      />{' '}
                      <b>{String.fromCharCode(65 + optIdx)}.</b> {opt.text}
                    </label>
                  ))}
                </fieldset>
              ))}
              {error && <p className="form-error" role="alert">{error}</p>}
              <button className="btn btn-primary" disabled={saving || !allAnswered} onClick={() => void submitExam(answers)}>
                {saving ? 'Submitting…' : 'Submit exam'}
              </button>
            </section>
          )}
        </>
      )}

      {result && (
        <div className="panel" role="status" style={{marginTop: 28}}>
          <h2>{result.result_accepted === false ? 'Result not accepted' : result.passed ? 'Passed' : 'Not yet passed'}</h2>
          <p>{result.score} / {result.total} ({Number(result.percentage).toFixed(1)}%)</p>
          <p className="muted">Monitoring has ended and the camera is off.</p>
          {result.monitoring && <p>Risk score: <b>{result.monitoring.risk_score} / 100</b> ({result.monitoring.risk_band}) · Chances: {result.monitoring.chances_used} of {result.monitoring.max_chances} used, {result.monitoring.chances_remaining} remaining. <button type="button" className="text-link" onClick={() => setShowRiskPopup(true)}>View reasons</button></p>}
          {result.answer_review && result.answer_review.length > 0 && (
            <div style={{margin: '16px 0'}}>
              <h3>Answer review</h3>
              {quiz.questions.map((q, idx) => {
                const rev = result.answer_review?.find(item => item.question_id === q.id);
                if (!rev) return null;
                return (
                  <div className="problem-row" key={q.id}>
                    <div>
                      <b>{idx + 1}. {q.question}</b>
                      <small className="muted">
                        Your choice: {(rev.selected || 'none').toUpperCase()} · Correct: {rev.correct_answer.toUpperCase()}
                      </small>
                    </div>
                    <span className={`tag ${rev.is_correct ? 't-ok' : 't-no'}`}>
                      {rev.is_correct ? 'Correct' : 'Incorrect'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
          {result.result_accepted === false && result.monitoring && result.monitoring.chances_remaining > 0 && <button type="button" className="btn btn-primary" onClick={() => {setResult(null); setAnswers({}); setStopped(false); setMonitoring(false); setBlocked(false); autoSubmittedRef.current = false; if (quiz.time_limit_minutes) setRemainingSeconds(quiz.time_limit_minutes * 60); setMonitorKey(key => key + 1);}}>Try again ({result.monitoring.chances_remaining} chance{result.monitoring.chances_remaining === 1 ? '' : 's'} remaining)</button>}{' '}
          <Link className="btn btn-primary" href={`/learning/${quiz.course}`}>Back to the course</Link>
        </div>
      )}
      {result?.monitoring && showRiskPopup && <RiskResultPopup result={result.monitoring} onClose={() => setShowRiskPopup(false)}/>}
    </main>
  );
}
