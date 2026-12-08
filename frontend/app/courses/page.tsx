'use client';
import VenusLoading from '../../components/VenusLoading';
import {Suspense,useEffect,useMemo,useState} from 'react';
import {useSearchParams} from 'next/navigation';
import CourseCard from '../../components/CourseCard';
import {api,list,Course} from '../../lib/api';

function CoursesInner(){
  const searchParams = useSearchParams();
  const[data,setData]=useState<Course[]>([]);
  const[q,setQ]=useState('');
  const[cat,setCat]=useState('All');
  const[loading,setLoading]=useState(true);
  const[error,setError]=useState('');
  useEffect(()=>{api('/courses/').then(d=>setData(list(d))).catch(e=>setError(e.message)).finally(()=>setLoading(false))},[]);
  // The nav search lands here as /courses?q=... — pick the query up, and
  // keep the box in sync if the query changes while on this page.
  useEffect(()=>{setQ(searchParams.get('q')||'');},[searchParams]);
  const cats=['All',...Array.from(new Set(data.map(x=>x.category).filter(Boolean)))];
  const filtered=useMemo(()=>data.filter(x=>(cat==='All'||x.category===cat)&&(`${x.title} ${x.description} ${x.category} ${x.instructor_name||''}`.toLowerCase().includes(q.toLowerCase()))),[data,q,cat]);
  return <main><section className="detail-hero"><div className="container"><div className="eyebrow">Find your next chapter</div><h1>Explore courses</h1><p className="muted">Practical, instructor-led learning for curious people.</p></div></section><section className="section"><div className="container"><div className="searchbar"><input aria-label="Search courses" placeholder="Search by topic, title, or skill…" value={q} onChange={e=>setQ(e.target.value)}/></div><div className="chip-row" role="group" aria-label="Filter courses by category">{cats.map(c=><button key={c} type="button" className="chip" aria-pressed={cat===c} onClick={()=>setCat(c)}>{c}</button>)}</div>{loading?<VenusLoading label="Loading courses…"/>:error?<div className="empty">Unable to load courses right now. Please try again.</div>:filtered.length?<div className="cards">{filtered.map((c,i)=><CourseCard key={c.id} course={c} index={i}/>)}</div>:<div className="empty">No courses match that search yet.</div>}</div></section></main>;
}

export default function Courses(){
  return <Suspense fallback={<VenusLoading label="Loading courses…"/>}><CoursesInner/></Suspense>;
}
