'use client';

import VenusLoading from '../../../components/VenusLoading';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {FormEvent, useCallback, useEffect, useState} from 'react';
import PortalShell from '../../../components/PortalShell';
import {api, all, post} from '../../../lib/api';

export default function Contest() {
  const {id} = useParams<{id: string}>();
  const [contest, setContest] = useState<any>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [participating, setParticipating] = useState(false);
  const [now, setNow] = useState(Date.now());

  const load = useCallback(async () => {
    try {
      const [value, attempts] = await Promise.all([
        api<any>(`/contests/${id}/`),
        all<any>('/contest-attempts/'),
      ]);
      setContest(value);
      setResult(attempts.find(attempt => Number(attempt.contest) === Number(id)) || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load contest.');
    }
  }, [id]);

  useEffect(() => {
    void load();
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (contest?.status !== 'upcoming') return;
    const timer = setInterval(() => { void load(); }, 3000);
    return () => clearInterval(timer);
  }, [contest?.status, load]);

  const active = Boolean(contest && now >= Date.parse(contest.starts_at) && now < Date.parse(contest.ends_at));
  const upcoming = Boolean(contest && now < Date.parse(contest.starts_at));
  const seconds = contest ? Math.max(0, Math.floor((Date.parse(contest.ends_at) - now) / 1000)) : 0;

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      setResult(await post(`/contests/${id}/submit/`, {answers}));
      setParticipating(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit contest.');
    } finally {
      setBusy(false);
    }
  }

  return <PortalShell title={contest?.title || 'Contest'}>
    {error && <p className="form-error" role="alert">{error}</p>}
    {!contest ? (error ? null : <VenusLoading label="Loading contest…"/>) : <section className="panel contest-detail">
      {contest.poster_url && <img className="contest-detail-banner" src={contest.poster_url} alt={`${contest.title} poster`}/>}
      <div className="contest-detail-body">
        {contest.status && <span className="tag">{contest.status}</span>}
        <h2>{contest.title}</h2>
        <p className="muted">{new Date(contest.starts_at).toLocaleString()} – {new Date(contest.ends_at).toLocaleString()}</p>
        <p><strong>{active ? `Time remaining ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : upcoming ? `Starts ${new Date(contest.starts_at).toLocaleString()}` : 'Contest closed'}</strong></p>

        {contest.prize && <><h3>Prize pool</h3><p>{contest.prize}</p></>}
        {contest.prizes?.length > 0 && <ul>{contest.prizes.map((prize: any) => <li key={prize.position}>Place {prize.position}: {prize.prize_label}</li>)}</ul>}
        {contest.description && <><h3>Contest details</h3><p>{contest.description}</p></>}
        {contest.participation_details && <><h3>Participation details</h3><p>{contest.participation_details}</p></>}

        {result ? <div className="empty">
          <h3>Submission graded</h3>
          <p>{result.score} / {result.total} · {Number(result.percentage).toFixed(1)}%</p>
          <div className="actions">
            <Link href={`/leaderboard?contest=${id}`} className="btn btn-primary">View results</Link>
            <Link href="/contests" className="btn btn-ghost">Go back</Link>
          </div>
        </div> : !participating ? <div className="actions">
          <button type="button" className="btn btn-primary" disabled={!active} onClick={() => setParticipating(true)}>
            {active ? 'Participate' : upcoming ? 'Participate when it starts' : 'Contest closed'}
          </button>
          <Link href="/contests" className="btn btn-ghost">Go back</Link>
        </div> : <form onSubmit={submit}>
          <h3>Contest questions</h3>
          {contest.questions.map((question: any) => <fieldset className="field" key={question.id}>
            <legend>{question.question}</legend>
            {['a', 'b', 'c', 'd'].filter(key => question[`option_${key}`]).map(key => <label key={key} style={{display: 'block', margin: '10px 0'}}>
              <input type="radio" name={String(question.id)} value={key} disabled={!active || busy} checked={answers[question.id] === key} onChange={() => setAnswers({...answers, [question.id]: key})}/>{' '}{question[`option_${key}`]}
            </label>)}
          </fieldset>)}
          <p className="muted">One submission per contest. Unanswered questions receive no credit.</p>
          <div className="actions">
            <button className="btn btn-primary" disabled={!active || busy || !contest.questions.length}>{busy ? 'Submitting…' : 'Submit contest'}</button>
            <button type="button" className="btn btn-ghost" onClick={() => setParticipating(false)}>Back to details</button>
            <Link href="/contests" className="btn btn-ghost">Go back</Link>
          </div>
        </form>}
      </div>
    </section>}
  </PortalShell>;
}
