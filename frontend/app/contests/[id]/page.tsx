'use client';

import VenusLoading from '../../../components/VenusLoading';
import Link from 'next/link';
import {useParams, useRouter} from 'next/navigation';
import {FormEvent, useCallback, useEffect, useState} from 'react';
import PortalShell from '../../../components/PortalShell';
import ProctorMonitor, {RiskResultPopup} from '../../../components/ProctorMonitor';
import {api, all, post} from '../../../lib/api';

export default function Contest() {
  const {id} = useParams<{id: string}>();
  const router = useRouter();
  const [contest, setContest] = useState<any>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<any>(null);
  const [hackathonSubmission, setHackathonSubmission] = useState<any>(null);
  const [project, setProject] = useState({project_title: '', description: '', project_url: ''});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [participating, setParticipating] = useState(false);
  const [monitoring, setMonitoring] = useState(false);
  const [monitoringBlocked, setMonitoringBlocked] = useState(false);
  const [monitoringStopped, setMonitoringStopped] = useState(false);
  const [showRiskPopup, setShowRiskPopup] = useState(false);
  const [monitorKey, setMonitorKey] = useState(0);
  const [now, setNow] = useState(Date.now());

  const load = useCallback(async () => {
    try {
      const value = await api<any>(`/contests/${id}/`);
      setContest(value);
      if (value.event_type === 'hackathon') {
        const submissions = await all<any>(`/contests/${id}/hackathon-submissions/`);
        const own = submissions[0] || null;
        setHackathonSubmission(own);
        if (own) setProject({project_title: own.project_title || '', description: own.description || '', project_url: own.project_url || ''});
        setResult(null);
      } else {
        const attempts = (await all<any>('/contest-attempts/'))
          .filter(attempt => Number(attempt.contest) === Number(id));
        // Accepted result wins; otherwise keep the latest rejected chance
        // so its risk score/reasons and remaining chances stay visible.
        setResult(attempts.find(attempt => attempt.result_accepted !== false) || attempts[0] || null);
        setHackathonSubmission(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load contest or hackathon.');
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

  const isHackathon = contest?.event_type === 'hackathon';
  const typeLabel = isHackathon ? 'Hackathon' : 'Contest';
  const active = Boolean(contest && now >= Date.parse(contest.starts_at) && now < Date.parse(contest.ends_at));
  const upcoming = Boolean(contest && now < Date.parse(contest.starts_at));
  const seconds = contest ? Math.max(0, Math.floor((Date.parse(contest.ends_at) - now) / 1000)) : 0;
  const acceptedResult = result && result.result_accepted !== false ? result : null;
  const rejectedResult = result && result.result_accepted === false ? result : null;
  const chancesRemaining = rejectedResult?.monitoring?.chances_remaining ?? 0;

  async function submitContest(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const submitted = await post(`/contests/${id}/submit/`, {answers});
      setResult(submitted);
      setShowRiskPopup(Boolean(submitted.monitoring));
      setMonitoringStopped(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit contest.');
    } finally {
      setBusy(false);
    }
  }

  async function submitHackathon(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const saved = await post(`/contests/${id}/hackathon-submissions/`, project);
      setHackathonSubmission(saved);
      setProject({project_title: saved.project_title || '', description: saved.description || '', project_url: saved.project_url || ''});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit hackathon project.');
    } finally {
      setBusy(false);
    }
  }

  const resultAvailable = Boolean(contest && !upcoming && !active && contest.result_published && (!isHackathon || contest.result_announcement || contest.result_url));

  function seeResult() {
    if (resultAvailable && !isHackathon) {
      router.push(`/leaderboard?contest=${id}`);
      return;
    }
    if (resultAvailable && isHackathon && contest.result_url) {
      window.location.assign(contest.result_url);
      return;
    }
    setShowResult(current => !current);
  }

  const resultPanel = showResult && <div className="empty" role="status">
    <h3>{typeLabel} result</h3>
    {upcoming ? <p>The {typeLabel.toLowerCase()} has not started yet.</p>
      : active ? <p>The {typeLabel.toLowerCase()} is ongoing.</p>
      : resultAvailable && isHackathon && contest.result_announcement ? <p>{contest.result_announcement}</p>
      : <p>Result is not published.</p>}
  </div>;

  const seeResultButton = <button type="button" className="btn btn-primary" onClick={seeResult}>See result</button>;

  return <PortalShell title={contest?.title || 'Contest & Hackathon'}>
    {error && <p className="form-error" role="alert">{error}</p>}
    {!contest ? (error ? null : <VenusLoading label="Loading contest or hackathon…"/>) : <section className="panel contest-detail">
      {contest.poster_url && <img className="contest-detail-banner" src={contest.poster_url} alt={`${contest.title} poster`}/>}
      <div className="contest-detail-body">
        <div className="contest-detail-tags">
          <span className={`event-type-label ${isHackathon ? 'event-type-hackathon' : 'event-type-contest'}`}>{typeLabel}</span>
          {contest.status && <span className="tag">{contest.status}</span>}
        </div>
        <h2>{contest.title}</h2>
        <p className="muted">{new Date(contest.starts_at).toLocaleString()} – {new Date(contest.ends_at).toLocaleString()}</p>
        <p><strong>{active ? `Time remaining ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : upcoming ? `Starts ${new Date(contest.starts_at).toLocaleString()}` : `${typeLabel} closed`}</strong></p>

        {contest.prize && <><h3>Prize pool</h3><p>{contest.prize}</p></>}
        {contest.prizes?.length > 0 && <ul>{contest.prizes.map((prize: any) => <li key={prize.position}>Place {prize.position}: {prize.prize_label}</li>)}</ul>}
        {contest.description && <><h3>{typeLabel} details</h3><p>{contest.description}</p></>}
        {contest.participation_details && (!isHackathon || participating) && <><h3>Participation details</h3><p>{contest.participation_details}</p></>}
        {isHackathon && participating && <section aria-label="Hackathon stages">
          <h3>Hackathon stages</h3>
          <div className="empty">
            <h4>Stage 1 — Preliminary idea/project submission</h4>
            <p>This is the only submission stage open now. Submit your preliminary idea/project below during the active window; one submission per learner, editable until the deadline. Include your GitHub repository link and PDF/project document link as instructed above.</p>
          </div>
          <div className="empty">
            <h4>Stage 2 — Qualification / next round</h4>
            <p>Qualified teams/participants continue to the next round after qualification. There is no separate Stage 2 submission form now.</p>
          </div>
          <div className="empty">
            <h4>Stage 3 — Final project presentation/showcase</h4>
            <p>Finalists present/showcase their project. Venue: to be announced / shown in the hackathon details.</p>
          </div>
        </section>}

        <div className="actions">
          {active && !participating && (isHackathon || !acceptedResult) && (!rejectedResult || chancesRemaining > 0) && <button type="button" className="btn btn-primary" onClick={() => {setParticipating(true); setMonitoringStopped(false); setMonitoring(false); setAnswers({}); setMonitorKey(key => key + 1);}}>{isHackathon && hackathonSubmission ? 'Update submission' : rejectedResult ? `Try again (${chancesRemaining} chance${chancesRemaining === 1 ? '' : 's'} remaining)` : 'Participate'}</button>}
          {seeResultButton}
          <Link href="/contests" className="btn btn-ghost">Go back</Link>
        </div>
        {resultPanel}

        {!isHackathon && acceptedResult ? <div className="empty">
          <h3>Submission accepted</h3>
          <p>{acceptedResult.score} / {acceptedResult.total} · {Number(acceptedResult.percentage).toFixed(1)}%</p>
          {acceptedResult.monitoring && <p>Risk score: <b>{acceptedResult.monitoring.risk_score} / 100</b> ({acceptedResult.monitoring.risk_band}) · Chances: {acceptedResult.monitoring.chances_used} of {acceptedResult.monitoring.max_chances} used. <button type="button" className="text-link" onClick={() => setShowRiskPopup(true)}>View reasons</button></p>}
        </div> : !isHackathon && rejectedResult ? <div className="empty" role="alert">
          <h3>Result not accepted</h3>
          <p>Risk score: <b>{rejectedResult.monitoring?.risk_score ?? rejectedResult.risk_score} / 100</b>. Because it is 60 or higher, this result does not count for the leaderboard or points.</p>
          {rejectedResult.monitoring && <p>Chances: {rejectedResult.monitoring.chances_used} of {rejectedResult.monitoring.max_chances} used · {rejectedResult.monitoring.chances_remaining} remaining. <button type="button" className="text-link" onClick={() => setShowRiskPopup(true)}>View reasons</button></p>}
        </div> : isHackathon && hackathonSubmission ? <div className="empty">
          <h3>Project submitted</h3>
          <p><strong>{hackathonSubmission.project_title}</strong></p>
          <p>{hackathonSubmission.description}</p>
          <p><a className="text-link" href={hackathonSubmission.project_url} target="_blank" rel="noreferrer">{hackathonSubmission.project_url}</a></p>
          <p className="muted">Status: {hackathonSubmission.status}{active ? '. You can update this submission before the deadline.' : ''}</p>
        </div> : null}

        {participating && !isHackathon && <>
          <ProctorMonitor
            key={monitorKey}
            contestId={contest.id}
            stopped={monitoringStopped}
            onSessionChange={() => undefined}
            onMonitoringChange={(isActive, blocked) => { setMonitoring(isActive); setMonitoringBlocked(blocked); }}
          />
          {monitoringBlocked && !acceptedResult && <div className="empty" role="alert"><h3>Answer the contest once your camera is on</h3><p className="muted">The questions unlock as soon as the camera check passes.</p></div>}
        </>}

        {active && isHackathon && participating ? <form onSubmit={submitHackathon}>
          <h3>{hackathonSubmission ? 'Update your Stage 1 submission' : 'Submit your Stage 1 project'}</h3>
          <div className="field"><label htmlFor="hackathon-project-title">Project title</label><input id="hackathon-project-title" value={project.project_title} maxLength={200} required disabled={busy} onChange={event => setProject({...project, project_title: event.target.value})}/></div>
          <div className="field"><label htmlFor="hackathon-project-description">Project description</label><textarea id="hackathon-project-description" value={project.description} rows={6} maxLength={10000} required disabled={busy} onChange={event => setProject({...project, description: event.target.value})}/></div>
          <div className="field"><label htmlFor="hackathon-project-url">Project / repository / demo link</label><input id="hackathon-project-url" type="url" value={project.project_url} required disabled={busy} placeholder="https://…" onChange={event => setProject({...project, project_url: event.target.value})}/></div>
          <p className="muted">One submission per learner. You can update it before the hackathon ends.</p>
          <div className="actions">
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Submitting…' : hackathonSubmission ? 'Update Stage 1 submission' : 'Submit Stage 1 project'}</button>
          </div>
        </form> : active && !isHackathon && participating && !acceptedResult && monitoring && !monitoringBlocked ? <form onSubmit={submitContest}>
          <h3>Contest questions</h3>
          {contest.questions.map((question: any) => <fieldset className="field" key={question.id}>
            <legend>{question.question}</legend>
            {['a', 'b', 'c', 'd'].filter(key => question[`option_${key}`]).map(key => <label key={key} style={{display: 'block', margin: '10px 0'}}>
              <input type="radio" name={String(question.id)} value={key} disabled={busy} checked={answers[question.id] === key} onChange={() => setAnswers({...answers, [question.id]: key})}/>{' '}{question[`option_${key}`]}
            </label>)}
          </fieldset>)}
          <p className="muted">One accepted submission per contest. A risk score of 60 or higher is not accepted; maximum three monitored chances. Unanswered questions receive no credit.</p>
          <div className="actions">
            <button className="btn btn-primary" disabled={busy || !contest.questions.length}>{busy ? 'Submitting…' : 'Submit contest'}</button>
          </div>
        </form> : upcoming ? <p className="muted">{typeLabel} participation opens when it starts.</p> : null}
      </div>
    </section>}
    {result?.monitoring && showRiskPopup && <RiskResultPopup result={result.monitoring} onClose={() => setShowRiskPopup(false)}/>}
  </PortalShell>;
}
