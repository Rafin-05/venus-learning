'use client';
import VenusLoading from '../components/VenusLoading';
import {useEffect,useMemo,useState} from 'react';
import Link from 'next/link';
import CourseCard from '../components/CourseCard';
import {api,list,Course} from '../lib/api';

const heroPhrases = [
  ['Learn', 'boldly'],
  ['Build', 'skills'],
  ['Find', 'mentors'],
  ['Join', 'live classes'],
  ['Earn', 'certificates'],
  ['Venus', 'Learning'],
];

export default function Home(){
  const [courses,setCourses]=useState<Course[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [category,setCategory]=useState('All');
  const [heroScene,setHeroScene]=useState(0);
  useEffect(()=>{api('/courses/').then(d=>setCourses(list(d))).catch(e=>setError(e.message)).finally(()=>setLoading(false))},[]);
  useEffect(()=>{const timer=setInterval(()=>setHeroScene(scene=>(scene+1)%heroPhrases.length),1800);return()=>clearInterval(timer)},[]);
  const categories=useMemo(()=>['All',...Array.from(new Set(courses.map(c=>c.category).filter(Boolean)))],[courses]);
  const visible=category==='All'?courses:courses.filter(c=>c.category===category);
  const featured=visible.slice(0,6);
  const upcoming=visible.slice(6,9);

  return <main>
    <section className="hero-shell">
      <div className="container hero">
        <div className="hero-copy">
          <div className="eyebrow">Venus Learning</div>
          <h1>Grow into the <em>next version</em> of you.</h1>
          <p>Thoughtful courses, practical projects, and a community that makes progress feel possible. Find your next skill and make it yours.</p>
          <div className="actions">
            <Link className="btn btn-primary" href="/courses">Explore courses</Link>
            <Link className="btn btn-ghost" href="/register">Start learning free</Link>
          </div>
          <p className="hero-meta"><span>Free courses</span><span>Live classes</span><span>Mentor hiring</span></p>
        </div>
        <div className="hero-motion" aria-hidden="true">
          <span className="hero-motion-backdrop">VENUS</span>
          <span key={`flash-${heroScene}`} className="hero-motion-flash" />
          <span className="hero-motion-label hero-motion-label-left">Venus Learning</span>
          <span className="hero-motion-label hero-motion-label-right">Learn · Grow · Achieve</span>
          <span key={`spark-${heroScene}`} className="hero-motion-spark">✦</span>
          <span key={heroScene} className="hero-motion-phrase">
            {heroPhrases[heroScene].map((word,index)=>index===0
              ? <span key={word} className="hero-motion-word" style={{animationDelay:`${index*0.18}s`}}>{word}</span>
              : <em key={word} className="hero-motion-word" style={{animationDelay:`${index*0.18}s`}}>{word}</em>)}
            <i className="hero-motion-cursor" />
          </span>
          <span className="hero-motion-progress">
            {heroPhrases.map((phrase,index)=><i key={phrase.join('-')} className={index===heroScene?'active':undefined} />)}
          </span>
          <span className="hero-motion-foot">Courses · Mentors · Certificates</span>
        </div>
      </div>
    </section>

    <div className="container">
      <div className="welcome-strip">
        <p>Welcome to Venus Learning.<small>Browse the catalog — courses marked Free are free to enrol, and your progress is saved in your workspace.</small></p>
        <Link className="btn btn-ghost" href="/courses">Browse all courses</Link>
      </div>
    </div>

    <section className="section" aria-labelledby="featured-heading">
      <div className="container">
        <div className="section-head">
          <div><div className="eyebrow">Made for momentum</div><h2 id="featured-heading">Featured courses</h2></div>
          <Link href="/courses" className="text-link">View all courses →</Link>
        </div>
        {categories.length>1&&<div className="chip-row" role="group" aria-label="Filter featured courses by category">
          {categories.map(c=><button key={c} type="button" className="chip" aria-pressed={category===c} onClick={()=>setCategory(c)}>{c}</button>)}
        </div>}
        {loading?<VenusLoading label="Loading courses…"/>
        :error?<div className="empty">Courses are temporarily unavailable. Please try again shortly.</div>
        :featured.length?<div className="cards">{featured.map((c,i)=><CourseCard key={c.id} course={c} index={i}/>)}</div>
        :<div className="empty">No courses in this category yet. Check back soon.</div>}
      </div>
    </section>

    <section className="section" aria-labelledby="upcoming-heading" style={{paddingTop:0}}>
      <div className="container">
        <div className="section-head">
          <div><div className="eyebrow">Keep going</div><h2 id="upcoming-heading">Upcoming sessions</h2></div>
        </div>
        {loading?<VenusLoading label="Loading courses…"/>
        :error?<div className="empty">Courses are temporarily unavailable. Please try again shortly.</div>
        :upcoming.length?<div className="panel upcoming-list">
          {upcoming.map(c=><div className="upcoming-row" key={c.id}>
            <div>
              <span className="tag">{c.category||'Learning path'}</span>
              <h3><Link href={`/courses/${c.id}`}>{c.title}</Link></h3>
              <div className="meta"><span>By {c.instructor_name||'Venus instructor'}</span>{c.level&&<span>{c.level}</span>}{c.lesson_count!=null&&<span>{c.lesson_count} lessons</span>}</div>
            </div>
            <Link className="btn btn-ghost" href={`/courses/${c.id}`}>View course</Link>
          </div>)}
        </div>
        :<div className="empty">Nothing scheduled beyond the featured courses yet. New live classes will appear here when instructors schedule them.</div>}
        <p className="muted upcoming-note">Live class times appear here once an instructor schedules one.</p>
      </div>
    </section>

    <section className="section closing" style={{paddingTop:0}}>
      <div className="container">
        <div className="eyebrow">A kinder way to learn</div>
        <h2>Build skills. Keep your spark.</h2>
        <p className="muted">Track your progress, celebrate small wins, and learn from instructors who care about the work behind the outcome.</p>
      </div>
    </section>
  </main>;
}
