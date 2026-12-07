'use client';
import VenusLoading from '../../../components/VenusLoading';
import AssetUpload from '../../../components/AssetUpload';
import Link from 'next/link';
import {FormEvent, useState} from 'react';
import {AdminPage, useCollection, Notice, Action, api, list, post, patch, remove} from '../_components';

const template = [{id: 'q1', question: 'What is 2 + 2?', option_a: '3', option_b: '4', option_c: '5', option_d: '6', correct_answer: 'b'}];
const local = (value: string) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export default function Contests() {
  const {data, loading, error, reload} = useCollection<any>('/contests/');
  const [edit, setEdit] = useState<any>(null);
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [submissionsFor, setSubmissionsFor] = useState<any>(null);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [submissionsError, setSubmissionsError] = useState('');

  function begin(contest?: any) {
    setFormError('');
    setEdit(contest ? {
      ...contest,
      event_type: contest.event_type || 'contest',
      result_published: Boolean(contest.result_published),
      result_announcement: contest.result_announcement || '',
      result_url: contest.result_url || '',
      poster_url: contest.poster_url || '',
      participation_details: contest.participation_details || '',
      starts_at: local(contest.starts_at),
      ends_at: local(contest.ends_at),
      questionsText: JSON.stringify(contest.questions, null, 2),
      prizesText: JSON.stringify(contest.prizes || [], null, 2),
    } : {
      event_type: 'contest', result_published: false, result_announcement: '', result_url: '', title: '', description: '', poster_url: '', participation_details: '', starts_at: '', ends_at: '', prize: '',
      questionsText: JSON.stringify(template, null, 2),
      prizesText: JSON.stringify([{position: 1, prize_label: 'First-place recognition'}], null, 2),
    });
  }

  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setFormError('');
    try {
      const questions = edit.event_type === 'hackathon' ? [] : JSON.parse(edit.questionsText);
      const prizes = JSON.parse(edit.prizesText);
      if (!Array.isArray(questions) || (edit.event_type !== 'hackathon' && !questions.length) || !Array.isArray(prizes)) throw new Error('Contest questions must be a nonempty array and prizes must be an array.');
      const start = new Date(edit.starts_at), end = new Date(edit.ends_at);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) throw new Error('Enter a valid start and a later end.');
      const body = {
        event_type: edit.event_type || 'contest',
        title: edit.title,
        description: edit.description,
        poster_url: edit.poster_url || '',
        participation_details: edit.participation_details || '',
        starts_at: start.toISOString(),
        ends_at: end.toISOString(),
        prize: edit.prize,
        questions,
        prizes,
        result_published: Boolean(edit.result_published),
        result_announcement: edit.result_announcement || '',
        result_url: edit.result_url || '',
      };
      if (edit.id) await patch(`/contests/${edit.id}/`, body); else await post('/contests/', body);
      setEdit(null); reload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save contest or hackathon.');
    } finally { setBusy(false); }
  }

  async function erase(id: number) {
    if (window.confirm('Permanently delete this contest/hackathon and its submissions/results?')) {
      await remove(`/contests/${id}/`); reload();
    }
  }

  async function toggleResult(contest: any) {
    await patch(`/contests/${contest.id}/`, {result_published: !contest.result_published});
    reload();
  }

  async function viewSubmissions(contest: any) {
    setSubmissionsError('');
    try {
      setSubmissions(list(await api(`/contests/${contest.id}/hackathon-submissions/`)));
      setSubmissionsFor(contest);
    } catch (err) {
      setSubmissionsError(err instanceof Error ? err.message : 'Could not load hackathon submissions.');
    }
  }

  return <AdminPage title="Contest & Hackathon management">
    <div className="panel">
      <button className="btn btn-primary" onClick={() => begin()}>New contest / hackathon</button>
      <Notice error={error}/>
      {loading ? <VenusLoading label="Loading contests and hackathons…"/> : <div className="table-wrap"><table className="table">
        <thead><tr><th>Contest / Hackathon</th><th>Type</th><th>Window (UTC)</th><th>Status</th><th>Result</th><th>Actions</th></tr></thead>
        <tbody>{data.map(contest => <tr key={contest.id}>
          <td>{contest.poster_url && <img className="contest-admin-thumb" src={contest.poster_url} alt=""/>}{contest.title}</td>
          <td><span className={`event-type-label ${contest.event_type === 'hackathon' ? 'event-type-hackathon' : 'event-type-contest'}`}>{contest.event_type === 'hackathon' ? 'Hackathon' : 'Contest'}</span></td>
          <td>{new Date(contest.starts_at).toISOString()}<br/>{new Date(contest.ends_at).toISOString()}</td>
          <td>{contest.status}</td>
          <td>{contest.result_published ? 'Published' : contest.event_type === 'hackathon' && contest.judge_result_submitted_at ? 'Judged result received — ready to publish' : contest.event_type === 'hackathon' ? 'Awaiting judge result' : 'Not published'}</td>
          <td>{contest.event_type === 'hackathon' ? <Action label="Submissions & judged result" onClick={() => viewSubmissions(contest)}/> : <Link className="text-link" href={`/leaderboard?contest=${contest.id}`}>Results</Link>}{' '}{contest.event_type === 'hackathon' && !contest.result_published && !contest.judge_result_submitted_at ? <span className="tag">Awaiting judge</span> : <Action label={contest.result_published ? 'Unpublish result' : 'Publish result'} onClick={() => toggleResult(contest)}/>}{' '}<Action label="Edit" onClick={() => begin(contest)}/>{' '}<Action label="Delete" onClick={() => erase(contest.id)}/></td>
        </tr>)}</tbody>
      </table></div>}
    </div>
    <Notice error={submissionsError}/>
    {submissionsFor && <section className="panel">
      <div className="panel-head"><h2>Hackathon submissions & judged result: {submissionsFor.title}</h2><button type="button" className="btn btn-ghost" onClick={() => setSubmissionsFor(null)}>Close</button></div>
      {submissionsFor.judge_result_submitted_at ? <div className="empty"><h3>Judged result received from Judge</h3><p>{submissionsFor.judge_result_announcement || 'No announcement supplied.'}</p><p className="muted">Admin publishes the final result; learners cannot see it before publication.</p></div> : <p className="muted">Awaiting the Judge to score, rank, and send the judged result to Admin.</p>}{submissions.length ? <div className="table-wrap"><table className="table">
        <thead><tr><th>Rank</th><th>Learner</th><th>Project</th><th>Description</th><th>Link</th><th>Judge score</th><th>Judge feedback</th><th>Status</th><th>Updated</th></tr></thead>
        <tbody>{[...submissions].sort((a, b) => (a.judge_rank ?? 9999) - (b.judge_rank ?? 9999)).map(submission => <tr key={submission.id}>
          <td>{submission.judge_rank ?? '—'}</td>
          <td>{submission.learner_name || submission.learner}</td>
          <td>{submission.project_title}</td>
          <td>{submission.description}</td>
          <td><a className="text-link" href={submission.project_url} target="_blank" rel="noreferrer">{submission.project_url}</a></td>
          <td>{submission.judge_score ?? '—'}{submission.judge_score != null ? '/100' : ''}</td>
          <td>{submission.judge_feedback || '—'}</td>
          <td>{submission.status}</td>
          <td>{new Date(submission.updated_at).toLocaleString()}</td>
        </tr>)}</tbody>
      </table></div> : <p className="muted">No submissions yet.</p>}
    </section>}
    {edit && <form className="panel" onSubmit={save}>
      <h2>{edit.id ? 'Edit' : 'New'} {edit.event_type === 'hackathon' ? 'hackathon' : 'contest'}</h2>
      <p className="muted">Contests/hackathons with recorded submissions cannot be edited. Dates below use your device time zone and are saved as UTC.</p>
      <Notice error={formError}/>
      <div className="field"><label htmlFor="contest-type">Type</label><select id="contest-type" value={edit.event_type || 'contest'} onChange={event => setEdit({...edit, event_type: event.target.value})}><option value="contest">Contest</option><option value="hackathon">Hackathon</option></select></div>
      <div className="field"><label htmlFor="contest-title">Title</label><input id="contest-title" value={edit.title} maxLength={200} required onChange={event => setEdit({...edit, title: event.target.value})}/></div>
      <div className="field">
        <span>Poster / banner</span>
        {edit.poster_url && <img className="contest-poster-preview" src={edit.poster_url} alt="Poster preview"/>}
        <AssetUpload purpose="contest_poster" label={edit.poster_url ? 'Replace poster / banner' : 'Upload poster / banner'} onUploaded={url => setEdit((current: any) => ({...current, poster_url: url}))}/>
        {edit.poster_url && <button type="button" className="btn btn-ghost" onClick={() => setEdit({...edit, poster_url: ''})}>Remove poster</button>}
      </div>
      <div className="field"><label htmlFor="contest-description">{edit.event_type === 'hackathon' ? 'Hackathon' : 'Contest'} details</label><textarea id="contest-description" value={edit.description} rows={4} maxLength={10000} onChange={event => setEdit({...edit, description: event.target.value})}/></div>
      <div className="field"><label htmlFor="contest-participation">Participation details</label><textarea id="contest-participation" value={edit.participation_details} rows={4} maxLength={10000} placeholder="Who can join, how participation works, rules, and any important instructions." onChange={event => setEdit({...edit, participation_details: event.target.value})}/></div>
      <div className="field"><label htmlFor="contest-prize">Prize pool (optional)</label><input id="contest-prize" value={edit.prize} maxLength={200} placeholder="e.g. Tk 10,000 prize pool" onChange={event => setEdit({...edit, prize: event.target.value})}/></div>
      {[['starts_at', 'Starts (local time)'], ['ends_at', 'Ends (local time)']].map(([key, label]) => <div className="field" key={key}><label htmlFor={key}>{label}</label><input id={key} type="datetime-local" required value={edit[key]} onChange={event => setEdit({...edit, [key]: event.target.value})}/></div>)}
      {edit.event_type !== 'hackathon' && <div className="field"><label htmlFor="contest-questions">Questions JSON</label><textarea id="contest-questions" rows={12} value={edit.questionsText} onChange={event => setEdit({...edit, questionsText: event.target.value})}/><small>Each question needs a unique id, question, option_a/b (and optionally c/d), and correct_answer a–d.</small></div>}
      <div className="field"><label htmlFor="contest-prizes">Ranked prizes JSON</label><textarea id="contest-prizes" rows={5} value={edit.prizesText} onChange={event => setEdit({...edit, prizesText: event.target.value})}/><small>Use {`[{"position":1,"prize_label":"First prize"}]`} or [] for no ranked prizes. Prizes are labels only, not payment promises.</small></div>
      <div className="field"><label><input type="checkbox" checked={Boolean(edit.result_published)} disabled={edit.event_type === 'hackathon' && !edit.result_published && !edit.judge_result_submitted_at} onChange={event => setEdit({...edit, result_published: event.target.checked})}/> Result published</label><small>Ended contests redirect learners to the automatic leaderboard only when published. Hackathon results can be published only after a Judge sends the judged result to Admin.</small></div>
      <div className="field"><label htmlFor="contest-result-announcement">Result announcement (optional)</label><textarea id="contest-result-announcement" value={edit.result_announcement || ''} rows={3} maxLength={10000} onChange={event => setEdit({...edit, result_announcement: event.target.value})}/></div>
      <div className="field"><label htmlFor="contest-result-url">Result link (optional)</label><input id="contest-result-url" type="url" value={edit.result_url || ''} placeholder="https://…" onChange={event => setEdit({...edit, result_url: event.target.value})}/></div>
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : `Save ${edit.event_type === 'hackathon' ? 'hackathon' : 'contest'}`}</button>{' '}
      <button type="button" className="btn btn-soft" onClick={() => setEdit(null)}>Cancel</button>
    </form>}
  </AdminPage>;
}
