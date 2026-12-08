'use client';
import VenusLoading from '../../../components/VenusLoading';
import {useState} from 'react';
import {AdminPage,useCollection,Notice,Action,patch} from '../_components';
const CATEGORIES=[['payment','Payment'],['mentor_session','Mentor session'],['course_lesson','Course or lesson'],['account','Account'],['technical','Technical problem'],['learner_withdrawal','Learner withdrawal'],['other','Other']] as const;
const categoryLabel=(value:string)=>CATEGORIES.find(([key])=>key===value)?.[1]||'Other';
export default function Issues(){
  const{data,loading,error,reload}=useCollection<any>('/staff/issues/');
  const[draft,setDraft]=useState<Record<number,any>>({});
  const value=(x:any)=>draft[x.id]||{response:x.response||'',status:x.status||'open'};
  const save=async(x:any)=>{await patch(`/staff/issues/${x.id}/`,value(x));reload()};
  return <AdminPage title="Support issues"><div className="panel"><h2>Support inbox</h2><Notice error={error}/>{loading?<VenusLoading label="Loading issues…"/>:data.map(x=><div className="problem-row" key={x.id}><div><h3>{x.subject}</h3><span className="tag">{categoryLabel(x.category||'other')}</span><p>{x.message}</p><small className="muted">{x.user?.email||'User'} · {x.created_at}</small></div><div className="field"><label>Status</label><select value={value(x).status} onChange={e=>setDraft({...draft,[x.id]:{...value(x),status:e.target.value}})}><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select><label>Response</label><textarea rows={3} value={value(x).response} onChange={e=>setDraft({...draft,[x.id]:{...value(x),response:e.target.value}})}/><Action label="Save response" tone="primary" onClick={()=>save(x)}/></div></div>)}{!loading&&!data.length&&<p className="muted">No support issues.</p>}</div></AdminPage>;
}
