'use client';
import {useCallback, useEffect, useState} from 'react';
import PortalShell from '../../../components/PortalShell';
import VenusLoading from '../../../components/VenusLoading';
import SuccessMessage from '../../../components/SuccessMessage';
import {all, post} from '../../../lib/api';

const JUDGING_LABELS: Record<string, string> = {
  awaiting_judging: 'Awaiting judging',
  partially_evaluated: 'Partially evaluated',
  scores_saved: 'Scores saved — ready to send to Admin',
  sent_to_admin: 'Sent to Admin — awaiting publication',
  published: 'Published — judging locked',
  not_ended: 'Not yet ended — judging not open',
};
const judgingLabel = (row: any) => JUDGING_LABELS[row?.judging_status] || row?.status || '';

export default function JudgeHackathons() {
  const [hackathons, setHackathons] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [evaluations, setEvaluations] = useState<Record<number, {score: string; rank: string; feedback: string}>>({});
  const [announcement, setAnnouncement] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const loadHackathons = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const rows = (await all('/contests/')).filter((row: any) => row.event_type === 'hackathon');
      setHackathons(rows);
      const priority = ['awaiting_judging', 'partially_evaluated', 'scores_saved', 'sent_to_admin', 'not_ended', 'published'];
      const preferred = [...rows].sort((a: any, b: any) => priority.indexOf(a.judging_status) - priority.indexOf(b.judging_status))[0];
      setSelected((current: any) => rows.find((row: any) => row.id === current?.id) || preferred || null);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not load hackathons.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void loadHackathons(); }, [loadHackathons]);

  const loadSubmissions = useCallback(async (hackathon: any) => {
    if (!hackathon) { setSubmissions([]); return; }
    setError('');
    try {
      const rows = await all(`/contests/${hackathon.id}/hackathon-submissions/`);
      setSubmissions(rows);
      setEvaluations(Object.fromEntries(rows.map((row: any) => [row.id, {
        score: row.judge_score ?? '', rank: row.judge_rank ?? '', feedback: row.judge_feedback || '',
      }])));
      setAnnouncement(hackathon.judge_result_announcement || '');
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not load submissions.'); }
  }, []);
  useEffect(() => { void loadSubmissions(selected); }, [selected, loadSubmissions]);

  const ended = Boolean(selected && Date.now() >= Date.parse(selected.ends_at));
  const evaluatedCount = submissions.filter(row => row.judge_score !== null && row.judge_score !== undefined && row.judge_rank).length;
  const locked = Boolean(selected?.result_published);

  async function saveEvaluation(submission: any) {
    const value = evaluations[submission.id];
    setBusy(true); setError(''); setMessage('');
    try {
      await post(`/contests/${selected.id}/judge-submission/`, {
        submission: submission.id,
        score: Number(value.score),
        rank: Number(value.rank),
        feedback: value.feedback,
      });
      setMessage(`Saved judging for ${submission.project_title}.`);
      await loadHackathons();
      await loadSubmissions(selected);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save judging.'); }
    finally { setBusy(false); }
  }

  async function sendToAdmin() {
    setBusy(true); setError(''); setMessage('');
    try {
      const updated = await post(`/contests/${selected.id}/submit-judged-result/`, {announcement});
      setSelected(updated);
      setMessage('Judged result sent to Admin. Admin will publish the final result.');
      await loadHackathons();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not send the judged result to Admin.'); }
    finally { setBusy(false); }
  }

  return <PortalShell title="Hackathon judging" role="Judge" eyebrow="Judge, then send result to Admin">
    {error && <div className="form-error" role="alert">{error}</div>}
    {message && <SuccessMessage>{message}</SuccessMessage>}
    {loading ? <VenusLoading label="Loading hackathons…"/> : !hackathons.length ? <section className="panel"><p className="muted">No hackathons are scheduled yet.</p></section> : <>
      <section className="panel">
        <div className="field"><label htmlFor="judge-hackathon">Hackathon</label>
          <select id="judge-hackathon" value={selected?.id || ''} onChange={event => setSelected(hackathons.find(row => row.id === Number(event.target.value)) || null)}>
            {hackathons.map(row => <option key={row.id} value={row.id}>{row.title} — {judgingLabel(row)}{row.submission_count !== null && row.submission_count !== undefined ? ` · ${row.evaluated_submission_count || 0}/${row.submission_count} evaluated` : ''}</option>)}
          </select>
        </div>
        {selected && <><p><span className="tag">{judgingLabel(selected)}</span> <b>{evaluatedCount} of {submissions.length} submissions evaluated</b></p><p className="muted">{new Date(selected.starts_at).toLocaleString()} – {new Date(selected.ends_at).toLocaleString()}. {locked ? 'The final result is published and judging is locked.' : selected.judge_result_submitted_at ? 'Scores are saved and the result has been sent to Admin. Admin publishes the final result; editing a score will require sending it again.' : ended ? 'Score and rank every submission, save each evaluation, then send the judged result to Admin for publication.' : 'Judging opens after submissions close.'}</p></>}
      </section>
      <section className="panel">
        <div className="panel-head"><h2>Participants & submissions</h2><span className="muted">{evaluatedCount}/{submissions.length} evaluated</span></div>
        {submissions.length ? submissions.map(submission => {
          const value = evaluations[submission.id] || {score: '', rank: '', feedback: ''};
          const update = (patch: Partial<typeof value>) => setEvaluations(old => ({...old, [submission.id]: {...value, ...patch}}));
          return <div className="problem-row" key={submission.id}>
            <div>
              <h3>{submission.project_title} <span className="tag">{submission.judge_score !== null && submission.judge_score !== undefined && submission.judge_rank ? `Evaluated · score ${submission.judge_score} · rank ${submission.judge_rank}` : 'Awaiting judging'}</span></h3>
              <small className="muted">{submission.learner_name || submission.learner}<br/>{submission.description}<br/><a className="text-link" href={submission.project_url} target="_blank" rel="noreferrer">{submission.project_url}</a></small>
            </div>
            <span>
              <label>Score / 100 <input type="number" min="0" max="100" step="1" value={value.score} disabled={!ended || locked || busy} onChange={event => update({score: event.target.value})} style={{width: 90}}/></label>{' '}
              <label>Rank <input type="number" min="1" step="1" value={value.rank} disabled={!ended || locked || busy} onChange={event => update({rank: event.target.value})} style={{width: 80}}/></label>{' '}
              <input type="text" placeholder="Feedback" value={value.feedback} disabled={!ended || locked || busy} onChange={event => update({feedback: event.target.value})} style={{width: 220}}/>{' '}
              <button className="btn btn-primary" disabled={!ended || locked || busy} onClick={() => void saveEvaluation(submission)}>Save judging</button>
            </span>
          </div>;
        }) : <p className="muted">No submissions yet.</p>}
      </section>
      {selected && <section className="panel">
        <h2>Send judged result to Admin</h2>
        <p className="muted">Learners will not see this result until Admin publishes it.{submissions.length && evaluatedCount !== submissions.length ? ` Evaluate all submissions first (${evaluatedCount}/${submissions.length} done).` : ''}</p>
        <div className="field"><label htmlFor="judge-result-announcement">Result announcement (optional)</label>
          <textarea id="judge-result-announcement" rows={5} maxLength={10000} value={announcement} disabled={!ended || locked || busy} onChange={event => setAnnouncement(event.target.value)} placeholder="Leave blank to generate the announcement from ranks and scores."/>
        </div>
        <button className="btn btn-primary" disabled={!ended || locked || busy || !submissions.length || evaluatedCount !== submissions.length} onClick={() => void sendToAdmin()}>{selected.judge_result_submitted_at ? 'Send updated result to Admin' : 'Send judged result to Admin'}</button>
      </section>}
    </>}
  </PortalShell>;
}
