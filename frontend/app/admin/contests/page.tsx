'use client';
import VenusLoading from '../../../components/VenusLoading';
import AssetUpload from '../../../components/AssetUpload';
import Link from 'next/link';
import {FormEvent, useState} from 'react';
import {AdminPage, useCollection, Notice, Action, post, patch, remove} from '../_components';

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

  function begin(contest?: any) {
    setFormError('');
    setEdit(contest ? {
      ...contest,
      poster_url: contest.poster_url || '',
      participation_details: contest.participation_details || '',
      starts_at: local(contest.starts_at),
      ends_at: local(contest.ends_at),
      questionsText: JSON.stringify(contest.questions, null, 2),
      prizesText: JSON.stringify(contest.prizes || [], null, 2),
    } : {
      title: '', description: '', poster_url: '', participation_details: '', starts_at: '', ends_at: '', prize: '',
      questionsText: JSON.stringify(template, null, 2),
      prizesText: JSON.stringify([{position: 1, prize_label: 'First-place recognition'}], null, 2),
    });
  }

  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setFormError('');
    try {
      const questions = JSON.parse(edit.questionsText);
      const prizes = JSON.parse(edit.prizesText);
      if (!Array.isArray(questions) || !questions.length || !Array.isArray(prizes)) throw new Error('Questions must be a nonempty array and prizes must be an array.');
      const start = new Date(edit.starts_at), end = new Date(edit.ends_at);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) throw new Error('Enter a valid start and a later end.');
      const body = {
        title: edit.title,
        description: edit.description,
        poster_url: edit.poster_url || '',
        participation_details: edit.participation_details || '',
        starts_at: start.toISOString(),
        ends_at: end.toISOString(),
        prize: edit.prize,
        questions,
        prizes,
      };
      if (edit.id) await patch(`/contests/${edit.id}/`, body); else await post('/contests/', body);
      setEdit(null); reload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save contest.');
    } finally { setBusy(false); }
  }

  async function erase(id: number) {
    if (window.confirm('Permanently delete this contest and its results?')) {
      await remove(`/contests/${id}/`); reload();
    }
  }

  return <AdminPage title="Contest management">
    <div className="panel">
      <button className="btn btn-primary" onClick={() => begin()}>New contest</button>
      <Notice error={error}/>
      {loading ? <VenusLoading label="Loading contests…"/> : <div className="table-wrap"><table className="table">
        <thead><tr><th>Contest</th><th>Window (UTC)</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>{data.map(contest => <tr key={contest.id}>
          <td>{contest.poster_url && <img className="contest-admin-thumb" src={contest.poster_url} alt=""/>}{contest.title}</td>
          <td>{new Date(contest.starts_at).toISOString()}<br/>{new Date(contest.ends_at).toISOString()}</td>
          <td>{contest.status}</td>
          <td><Link className="text-link" href={`/leaderboard?contest=${contest.id}`}>Results</Link>{' '}<Action label="Edit" onClick={() => begin(contest)}/>{' '}<Action label="Delete" onClick={() => erase(contest.id)}/></td>
        </tr>)}</tbody>
      </table></div>}
    </div>
    {edit && <form className="panel" onSubmit={save}>
      <h2>{edit.id ? 'Edit' : 'New'} contest</h2>
      <p className="muted">Contests with recorded submissions cannot be edited. Dates below use your device time zone and are saved as UTC.</p>
      <Notice error={formError}/>
      <div className="field"><label htmlFor="contest-title">Title</label><input id="contest-title" value={edit.title} maxLength={200} required onChange={event => setEdit({...edit, title: event.target.value})}/></div>
      <div className="field">
        <span>Contest poster / banner</span>
        {edit.poster_url && <img className="contest-poster-preview" src={edit.poster_url} alt="Contest poster preview"/>}
        <AssetUpload purpose="contest_poster" label={edit.poster_url ? 'Replace poster / banner' : 'Upload poster / banner'} onUploaded={url => setEdit((current: any) => ({...current, poster_url: url}))}/>
        {edit.poster_url && <button type="button" className="btn btn-ghost" onClick={() => setEdit({...edit, poster_url: ''})}>Remove poster</button>}
      </div>
      <div className="field"><label htmlFor="contest-description">Contest details</label><textarea id="contest-description" value={edit.description} rows={4} maxLength={10000} onChange={event => setEdit({...edit, description: event.target.value})}/></div>
      <div className="field"><label htmlFor="contest-participation">Participation details</label><textarea id="contest-participation" value={edit.participation_details} rows={4} maxLength={10000} placeholder="Who can join, how participation works, rules, and any important instructions." onChange={event => setEdit({...edit, participation_details: event.target.value})}/></div>
      <div className="field"><label htmlFor="contest-prize">Prize pool (optional)</label><input id="contest-prize" value={edit.prize} maxLength={200} placeholder="e.g. Tk 10,000 prize pool" onChange={event => setEdit({...edit, prize: event.target.value})}/></div>
      {[['starts_at', 'Starts (local time)'], ['ends_at', 'Ends (local time)']].map(([key, label]) => <div className="field" key={key}><label htmlFor={key}>{label}</label><input id={key} type="datetime-local" required value={edit[key]} onChange={event => setEdit({...edit, [key]: event.target.value})}/></div>)}
      <div className="field"><label htmlFor="contest-questions">Questions JSON</label><textarea id="contest-questions" rows={12} value={edit.questionsText} onChange={event => setEdit({...edit, questionsText: event.target.value})}/><small>Each question needs a unique id, question, option_a/b (and optionally c/d), and correct_answer a–d.</small></div>
      <div className="field"><label htmlFor="contest-prizes">Ranked prizes JSON</label><textarea id="contest-prizes" rows={5} value={edit.prizesText} onChange={event => setEdit({...edit, prizesText: event.target.value})}/><small>Use {`[{"position":1,"prize_label":"First prize"}]`} or [] for no ranked prizes. Prizes are labels only, not payment promises.</small></div>
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save contest'}</button>{' '}
      <button type="button" className="btn btn-soft" onClick={() => setEdit(null)}>Cancel</button>
    </form>}
  </AdminPage>;
}
