'use client';
import {FormEvent,useCallback,useEffect,useState} from 'react';
import PortalShell from '../../components/PortalShell';
import SuccessMessage from '../../components/SuccessMessage';
import {all,post} from '../../lib/api';
const CATEGORIES=[['payment','Payment'],['mentor_session','Mentor session'],['course_lesson','Course or lesson'],['account','Account'],['technical','Technical problem'],['learner_withdrawal','Learner withdrawal'],['other','Other']] as const;
const categoryLabel=(value:string)=>CATEGORIES.find(([key])=>key===value)?.[1]||'Other';
export default function Issues(){
  const[subject,setSubject]=useState('Something is not working');
  const[category,setCategory]=useState('other');
  const[message,setMessage]=useState('');
  const[rows,setRows]=useState<any[]>([]);
  const[error,setError]=useState('');
  const[sent,setSent]=useState(false);
  const[busy,setBusy]=useState(false);
  const load=useCallback(()=>all('/issues/').then(setRows).catch(err=>setError(err.message)),[]);
  useEffect(()=>{void load();},[load]);
  async function submit(event:FormEvent){
    event.preventDefault();setBusy(true);setSent(false);setError('');
    try{await post('/issues/',{subject,category,message});setMessage('');setSent(true);await load();}
    catch(err){setError(err instanceof Error?err.message:'Could not send report.');}
    finally{setBusy(false);}
  }
  return <PortalShell title="Report an issue">
    <form className="panel form-panel" onSubmit={submit}>
      <h2>How can we help?</h2>
      <div className="field"><label htmlFor="category">What is this about?</label><select id="category" value={category} onChange={event=>{const next=event.target.value;setCategory(next);if(next==='learner_withdrawal'&&subject==='Something is not working')setSubject('Learner withdrawal request');}}>{CATEGORIES.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></div>
      {category==='learner_withdrawal'&&<p className="muted">Learners cannot withdraw directly. Use this ticket to ask the admin for a withdrawal — include the amount and the bKash, Nagad or Rocket number (or the last 4 digits of a card) the payout should go to, in the message below.</p>}
      <div className="field"><label htmlFor="subject">Subject</label><input id="subject" value={subject} onChange={event=>setSubject(event.target.value)} required maxLength={200}/></div>
      <div className="field"><label htmlFor="message">What happened?</label><textarea id="message" rows={6} value={message} onChange={event=>setMessage(event.target.value)} required maxLength={5000}/></div>
      {error&&<p className="form-error" role="alert">{error}</p>}
      {sent&&<SuccessMessage>Your report was sent.</SuccessMessage>}
      <button className="btn btn-primary" disabled={busy}>{busy?'Sending…':'Send report'}</button>
    </form>
    <section className="panel"><h2>Your reports</h2>{rows.length?rows.map(row=><article className="panel" key={row.id}><h3>{row.subject}</h3><span className="tag">{categoryLabel(row.category||'other')}</span><span className="tag">{row.status}</span><p>{row.message}</p><p className="muted">{new Date(row.created_at).toLocaleString()}</p>{row.response&&<p><strong>Team response:</strong> {row.response}</p>}</article>):<p className="muted">You have not sent a report yet.</p>}</section>
  </PortalShell>;
}
