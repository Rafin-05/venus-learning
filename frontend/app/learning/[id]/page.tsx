'use client';

import Link from 'next/link';
import {useParams, useSearchParams} from 'next/navigation';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {api, all, list, patch, post, endFocusSession, heartbeatFocusSession, startFocusSession, type FocusBadge, type FocusSession} from '../../../lib/api';
import {LearnerError, LearnerEmpty, LearnerLoading} from '../../../components/LearnerStates';
import AssetUpload from '../../../components/AssetUpload';

type Lesson = {id:number; title:string; description?:string; content:string; position:number; video_url?:string; provider?:string; provider_video_id?:string; document_url?:string; lesson_type:string; coding_language?:string; coding_boilerplate?:string; progress?:number; duration_seconds?:number|null; is_preview?:boolean; is_required?:boolean; watch_percentage?:number; resume_position_seconds?:number};
type Unit = {id:number; title:string; position:number; lessons:Lesson[]};
type Course = {id:number; title:string; description:string; instructor?:number | {id:number}; units?:Unit[]};
type Question = {id:number; question:string; option_a:string; option_b:string; option_c?:string; option_d?:string};
type Quiz = {id:number; title:string; is_final:boolean; monitor_exam?:boolean|null; is_monitored?:boolean; require_fullscreen?:boolean; pass_percentage:number; time_limit_minutes?:number|null; attempts_allowed?:number|null; questions:Question[]};
const message = (error:unknown) => error instanceof Error ? error.message : 'The request could not be completed.';
function safeLink(value?:string) {try {const url = new URL(value || '');return ['https:','http:'].includes(url.protocol) ? url.href : '';} catch {return '';}}
function youtubeEmbed(value?:string, providerVideoId?:string) {
  if (providerVideoId && /^[\w-]{11}$/.test(providerVideoId)) return `https://www.youtube-nocookie.com/embed/${providerVideoId}?enablejsapi=1`;
  try {
    const url = new URL(value || ''); if (url.protocol !== 'https:') return '';
    const host = url.hostname.toLowerCase(); let id = '';
    if (host === 'youtu.be') id = url.pathname.slice(1).split('/')[0];
    if (['www.youtube.com','youtube.com','www.youtube-nocookie.com'].includes(host)) id = url.searchParams.get('v') || url.pathname.match(/^\/(?:embed|shorts)\/([\w-]+)/)?.[1] || '';
    return /^[\w-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}?enablejsapi=1` : '';
  } catch {return '';}
}
declare global { interface Window { YT?: any; onYouTubeIframeAPIReady?: () => void; } }

export default function Learning() {
  const {id} = useParams<{id:string}>();
  const searchParams = useSearchParams();
  const previewRequested = searchParams.get('preview') === '1';
  const [previewAllowed,setPreviewAllowed] = useState(false);
  const preview = previewRequested && previewAllowed;
  const [course,setCourse] = useState<Course|null>(null);
  const [units,setUnits] = useState<Unit[]>([]);
  const [selectedId,setSelectedId] = useState<number|null>(null);
  const [quizzes,setQuizzes] = useState<Quiz[]>([]);
  const [answers,setAnswers] = useState<Record<number,Record<string,string>>>({});
  const [results,setResults] = useState<Record<number,any>>({});
  const [attempts,setAttempts] = useState<any[]>([]);
  const [progress,setProgress] = useState<Record<number,number>>({});
  const [error,setError] = useState(''); const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false); const [notice,setNotice] = useState('');
  const [code,setCode] = useState(''); const [language,setLanguage] = useState('71'); const [runnerResult,setRunnerResult] = useState('');
  const [playback,setPlayback] = useState<any>(null);
  const [resources,setResources] = useState<any[]>([]);
  const [assignments,setAssignments] = useState<any[]>([]);
  const [assignmentText,setAssignmentText] = useState<Record<number,string>>({});
  const [assignmentAsset,setAssignmentAsset] = useState<Record<number,string>>({});
  const [watched,setWatched] = useState(0);
  const [focusSession,setFocusSession] = useState<FocusSession|null>(null);
  const [focusPicker,setFocusPicker] = useState(false);
  const [focusError,setFocusError] = useState('');
  const [focusRemaining,setFocusRemaining] = useState(0);
  const [focusConfirmEnd,setFocusConfirmEnd] = useState(false);
  const [focusNotice,setFocusNotice] = useState('');
  const [focusCongrats,setFocusCongrats] = useState<FocusBadge|null>(null);
  const [playerDuration,setPlayerDuration] = useState(0);
  const watchedRef = useRef<Set<number>>(new Set());
  const playerRef = useRef<any>(null);
  const timerRef = useRef<any>(null);
  const focusSessionRef = useRef<FocusSession|null>(null);
  const focusCountRef = useRef(0);
  const focusLastHeartbeatRef = useRef(0);
  const focusIntervalRef = useRef<any>(null);
  const focusPlayingRef = useRef(false);
  const focusCsrfRef = useRef('');
  const focusAutoPlayRef = useRef(false);
  const lessons = useMemo(() => units.flatMap(unit => unit.lessons || []),[units]);
  const selected = lessons.find(lesson => lesson.id === selectedId) || null;
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [curriculum,lessonResponse,quizResponse,resourceResponse,assignmentResponse,attemptResponse,me] = await Promise.all([
        api(`/courses/${id}/curriculum/`), all(`/lessons/?course=${id}`), all(`/quizzes/?course=${id}`), all(`/resources/?course=${id}`), all(`/assignments/?course=${id}`),
        previewRequested ? Promise.resolve([]) : all(`/quiz-attempts/?course=${id}`),
        previewRequested ? api('/auth/me/').catch(() => null) : Promise.resolve(null)
      ]);
      const currentCourse = curriculum.course || curriculum;
      if (previewRequested) {
        const allowed = Boolean(me && (me.role === 'admin' || me.is_staff || (me.role === 'instructor' && Number(typeof currentCourse.instructor === 'object' ? currentCourse.instructor?.id : currentCourse.instructor) === Number(me.id))));
        setPreviewAllowed(allowed);
        if (!allowed) throw new Error('Learner view preview is available only to this course’s instructor or an admin.');
      }
      const actualLessons:Lesson[] = list(lessonResponse);
      const byId = new Map(actualLessons.map(lesson => [lesson.id,lesson]));
      const currentUnits:Unit[] = (curriculum.units || currentCourse.units || []).map((unit:Unit) => ({...unit,lessons:(unit.lessons || []).map(lesson => byId.get(lesson.id)).filter(Boolean)}));
      setCourse(currentCourse); setUnits(currentUnits); setQuizzes(list(quizResponse)); setResources(list(resourceResponse)); setAssignments(list(assignmentResponse)); setAttempts(list(attemptResponse));
      const saved:Record<number,number> = {};
      actualLessons.forEach(lesson => {saved[lesson.id] = previewRequested ? 0 : Number(lesson.progress || 0);});
      setProgress(saved); setSelectedId(current => current || actualLessons[0]?.id || null);
    } catch (err) {setError(message(err));} finally {setLoading(false);}
  },[id, previewRequested]);
  useEffect(() => {void load();},[load]);
  useEffect(() => {setCode(selected?.coding_boilerplate || '');setLanguage(({python:'71',javascript:'63',java:'62',cpp:'54','c++':'54',c:'50',go:'60',rust:'73'} as Record<string,string>)[String(selected?.coding_language || '').toLowerCase()] || selected?.coding_language || '71');setRunnerResult('');setNotice('');},[selectedId, selected?.coding_boilerplate, selected?.coding_language]);

  // PDF §6/§7: ask the backend for the embed identifier (enrollment is
  // checked server-side), then track actual playback with the YouTube
  // IFrame Player API — watched seconds, resume position and completion
  // at the course threshold. Paused time is not counted, and replayed
  // seconds are not double-counted.
  const sendProgress = useCallback(async (lessonId:number, extra:Record<string,number|undefined>) => {
    if (preview) return null;
    try {
      const result = await patch<{progress:number;watch_percentage:number}>(`/lessons/${lessonId}/progress/`, extra);
      setProgress(old => ({...old,[lessonId]:result.progress}));
      return result;
    } catch { return null; }
  }, [preview]);

  // Deep Focus: 30 or 60 minutes of video watching without switching
  // tabs. The timer only counts while the video is playing, carries
  // across lessons, and ends with no badge the moment the tab is hidden.
  const formatRemaining = (seconds:number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const stopFocusTimer = useCallback(() => { if (focusIntervalRef.current) { clearInterval(focusIntervalRef.current); focusIntervalRef.current = null; } }, []);
  const clearFocus = useCallback(() => { stopFocusTimer(); setFocusSession(null); setFocusPicker(false); setFocusConfirmEnd(false); }, [stopFocusTimer]);
  useEffect(() => { focusSessionRef.current = focusSession; }, [focusSession]);
  const sendFocusInterrupted = useCallback((sessionId:number) => {
    // A keepalive request (not sendBeacon: Django needs the CSRF header)
    // so the session still ends server-side when the tab closes.
    const token = focusCsrfRef.current;
    if (!token) return;
    try { void fetch(`/api/focus-sessions/${sessionId}/end/`, {method:'POST', keepalive:true, credentials:'same-origin', headers:{'Content-Type':'application/json','X-CSRFToken':token}, body: JSON.stringify({reason:'interrupted'})}); } catch { /* the page is going away */ }
  }, []);
  async function startFocus(target:number) {
    if (preview) return;
    setFocusError(''); setFocusNotice('');
    try {
      const session = await startFocusSession(target as 30 | 60);
      try { const tokenResponse = await fetch('/api/auth/csrf/', {credentials:'same-origin', cache:'no-store'}); const tokenData = await tokenResponse.json(); if (typeof tokenData.csrfToken === 'string') focusCsrfRef.current = tokenData.csrfToken; } catch { /* ending still works while the tab stays open */ }
      focusCountRef.current = 0; focusLastHeartbeatRef.current = 0;
      setFocusRemaining(session.target_minutes * 60);
      setFocusSession(session); setFocusPicker(false);
    } catch (err) { setFocusError(message(err)); }
  }
  async function endFocusNow() {
    const session = focusSessionRef.current; if (!session) return;
    try { await endFocusSession(session.id, 'interrupted'); } catch { /* the session is over either way */ }
    clearFocus(); setFocusNotice('Focus session ended. No badge was earned.');
  }
  useEffect(() => {
    if (!focusSession) return;
    const targetSeconds = focusSession.target_minutes * 60;
    focusIntervalRef.current = setInterval(() => {
      if (!focusPlayingRef.current) return;
      focusCountRef.current += 1;
      const counted = focusCountRef.current;
      setFocusRemaining(Math.max(0, targetSeconds - counted));
      if (counted >= targetSeconds) {
        stopFocusTimer();
        const session = focusSessionRef.current;
        if (!session) return;
        void heartbeatFocusSession(session.id, targetSeconds).then(result => { if (result.badge) setFocusCongrats(result.badge); setFocusSession(null); }).catch(() => { setFocusSession(null); });
        return;
      }
      if (counted % 15 === 0 && counted !== focusLastHeartbeatRef.current) {
        focusLastHeartbeatRef.current = counted;
        const session = focusSessionRef.current;
        if (session) void heartbeatFocusSession(session.id, counted).catch(() => { /* retried on the next heartbeat */ });
      }
    }, 1000);
    return () => stopFocusTimer();
  }, [focusSession, stopFocusTimer]);
  useEffect(() => {
    const onVisibility = () => {
      const session = focusSessionRef.current;
      if (!session || !document.hidden) return;
      try { if (playerRef.current) playerRef.current.pauseVideo(); } catch { /* player not ready */ }
      sendFocusInterrupted(session.id);
      focusSessionRef.current = null;
      setFocusSession(null);
      setFocusNotice('Focus session ended — you switched tabs, so no badge was earned.');
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      const session = focusSessionRef.current;
      if (!session) return;
      sendFocusInterrupted(session.id);
      event.preventDefault();
      event.returnValue = '';
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => { document.removeEventListener('visibilitychange', onVisibility); window.removeEventListener('beforeunload', onBeforeUnload); };
  }, [sendFocusInterrupted]);
  useEffect(() => {
    if (!selected) return;
    let active = true;
    watchedRef.current = new Set();
    focusPlayingRef.current = false;
    setWatched(0);
    setPlayerDuration(0);
    setPlayback(null);
    playerRef.current = null;
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    if (selected.lesson_type !== 'video') return () => { active = false; };
    api(`/lessons/${selected.id}/playback/`).then(data => { if (active) { setPlayback({ ...data, lesson: selected.id }); setWatched(Math.round((data.watch_percentage || 0) * (data.duration_seconds || selected.duration_seconds || 0) / 100)); } }).catch(() => { if (active) setPlayback({ lesson: selected.id, embed_url: youtubeEmbed(selected.video_url, selected.provider_video_id), duration_seconds: selected.duration_seconds, resume_position_seconds: selected.resume_position_seconds || 0, watch_percentage: selected.watch_percentage || 0, completion_threshold: 90 }); });
    return () => { active = false; if (timerRef.current) clearInterval(timerRef.current); };
  }, [selectedId, selected?.lesson_type]);

  const activePlayback = playback?.lesson === selected?.id ? playback : null;
  const activeEmbed = selected?.lesson_type === 'video' ? (activePlayback?.embed_url || youtubeEmbed(selected?.video_url, selected?.provider_video_id)) : '';

  useEffect(() => {
    if (!activeEmbed || !selected || selected.lesson_type !== 'video') return;
    const playerId = `lesson-player-${selected.id}`;
    let cancelled = false;
    const startPlayer = () => {
      if (cancelled || !window.YT || !window.YT.Player) return;
      const el = document.getElementById(playerId);
      if (!el) return;
      const duration = activePlayback?.duration_seconds || selected.duration_seconds || 0;
      try {
        playerRef.current = new window.YT.Player(playerId, {
          events: {
            onReady: (event:any) => { if (cancelled) return; const resume = activePlayback?.resume_position_seconds || 0; if (resume > 0) event.target.seekTo(resume, true); if (focusAutoPlayRef.current) { focusAutoPlayRef.current = false; try { event.target.playVideo(); } catch { /* the learner presses play */ } } },
            onStateChange: (event:any) => {
              if (cancelled) return;
              const YT = window.YT;
              if (event.data === YT.PlayerState.PLAYING) {
                focusPlayingRef.current = true;
                if (timerRef.current) clearInterval(timerRef.current);
                timerRef.current = setInterval(() => {
                  try {
                    const player = playerRef.current; if (!player) return;
                    const current = Math.floor(player.getCurrentTime() || 0);
                    const dur = Math.floor(player.getDuration() || duration || 0);
                    if (dur > 0) setPlayerDuration(dur);
                    watchedRef.current.add(current);
                    const total = watchedRef.current.size;
                    setWatched(total);
                    if (total % 15 === 0) void sendProgress(selected.id, { watched_seconds: total, duration_seconds: dur || undefined, resume_position_seconds: current });
                  } catch { /* player not ready */ }
                }, 1000);
              } else {
                focusPlayingRef.current = false;
                if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
                if (event.data === YT.PlayerState.PAUSED || event.data === YT.PlayerState.ENDED) {
                  try {
                    const player = playerRef.current; if (!player) return;
                    const current = Math.floor(player.getCurrentTime() || 0);
                    const dur = Math.floor(player.getDuration() || duration || 0);
                    if (dur > 0) setPlayerDuration(dur);
                    void sendProgress(selected.id, { watched_seconds: watchedRef.current.size, duration_seconds: dur || undefined, resume_position_seconds: current });
                  } catch { /* ignore */ }
                  if (event.data === YT.PlayerState.ENDED) {
                    // Deep Focus carries across videos: keep the session
                    // running into the next lesson until the time is up.
                    const focus = focusSessionRef.current;
                    if (focus && focusCountRef.current < focus.target_minutes * 60) {
                      const currentIndex = lessons.findIndex(lesson => lesson.id === selected.id);
                      const next = lessons[currentIndex + 1];
                      if (next) { focusAutoPlayRef.current = true; setSelectedId(next.id); }
                    }
                  }
                }
              }
            },
          },
        });
      } catch { /* ignore if iframe unmounted mid-init */ }
    };
    if (window.YT?.Player) { startPlayer(); }
    else {
      if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        document.body.appendChild(tag);
      }
      window.onYouTubeIframeAPIReady = () => startPlayer();
    }
    return () => { cancelled = true; playerRef.current = null; if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; } };
  }, [activeEmbed, selectedId]);

  async function complete() {
    if (!selected || selected.lesson_type === 'coding') return;
    if (preview) {
      const index = lessons.findIndex(lesson => lesson.id === selected.id);
      if (lessons[index+1]) setSelectedId(lessons[index+1].id);
      return;
    }
    setSaving(true);setNotice('');
    try {
      if (selected.lesson_type === 'video') {
        const threshold = activePlayback?.completion_threshold ?? 90;
        const duration = playerDuration || activePlayback?.duration_seconds || selected.duration_seconds || 0;
        const pct = duration ? Math.min(100, Math.round(watched * 100 / duration)) : (activePlayback?.watch_percentage || 0);
        if (pct < threshold) { setNotice(`Watch ${threshold}% of this video to complete it — you are at ${pct}%.`); return; }
        const result = await sendProgress(selected.id, { watched_seconds: watched, duration_seconds: duration || undefined, resume_position_seconds: activePlayback?.resume_position_seconds || 0 });
        if (result) setNotice('Lesson progress saved.');
      } else {
        const result = await patch<{progress:number}>(`/lessons/${selected.id}/progress/`,{progress:100});
        setProgress(old => ({...old,[selected.id]:result.progress}));setNotice('Lesson progress saved.');
      }
      const index = lessons.findIndex(lesson => lesson.id === selected.id);
      if (lessons[index+1]) setSelectedId(lessons[index+1].id);
    } catch (err) {setNotice(message(err));} finally {setSaving(false);}
  }

  async function submitAssignment(assignment:any) {
    if (preview) { setNotice('Preview only — assignment submission is disabled.'); return; }
    const text = (assignmentText[assignment.id] || '').trim();
    const asset = assignmentAsset[assignment.id] || '';
    if (assignment.accepted_types === 'file' && !asset) { setNotice('This assignment requires a file upload.'); return; }
    if (assignment.accepted_types === 'text' && !text) { setNotice('This assignment requires a text response.'); return; }
    if (!asset && !text) { setNotice('Upload a file or enter a text response.'); return; }
    setSaving(true); setNotice('');
    try {
      await post('/assignment-submissions/', { assignment: assignment.id, text_response: text, asset: asset || null });
      setNotice('Assignment submitted.');
      setAssignmentText(old => ({ ...old, [assignment.id]: '' }));
      setAssignmentAsset(old => ({ ...old, [assignment.id]: '' }));
    } catch (err) { setNotice(message(err)); } finally { setSaving(false); }
  }
  async function runCode() {
    if (preview) { setNotice('Preview only — code execution/submission is disabled.'); return; }
    if (!selected) return;setSaving(true);setRunnerResult('');
    try {
      const result = await post(`/lessons/${selected.id}/run/`,{code,language_id:Number(language)});
      const parts = [typeof result.output === 'string' ? result.output.trimEnd() : '', typeof result.stderr === 'string' ? result.stderr.trimEnd() : ''].filter(Boolean);
      setRunnerResult(parts.length ? parts.join('\n') : (typeof result.status === 'string' ? result.status : JSON.stringify(result,null,2)));
      if (result.passed) {setProgress(old => ({...old,[selected.id]:100}));setNotice('Challenge passed. Lesson completion saved.');}
      else setNotice('The challenge has not passed. Review the execution result and try again.');
    } catch (err) {setRunnerResult(message(err));} finally {setSaving(false);}
  }
  async function submitQuiz(quiz:Quiz) {
    if (preview) { setNotice('Preview only — quiz submission is disabled.'); return; }
    setSaving(true);setNotice('');
    try {const result = await post(`/quizzes/${quiz.id}/submit/`,{answers:answers[quiz.id] || {}});setResults(old => ({...old,[quiz.id]:result}));all(`/quiz-attempts/?course=${id}`).then(rows => setAttempts(list(rows))).catch(()=>{});}
    catch (err) {setNotice(message(err));} finally {setSaving(false);}
  }
  if (loading) return <main className="learn-page"><LearnerLoading label="Loading your course…"/></main>;
  if (error || !course) return <main className="learn-page"><LearnerError message={error || 'Course not found.'} retry={load}/><p><Link href={`/courses/${id}`}>Course overview and enrollment</Link></p></main>;
  const embed = activeEmbed; const index = lessons.findIndex(lesson => lesson.id === selectedId);
  const videoDuration = playerDuration || activePlayback?.duration_seconds || selected?.duration_seconds || 0;
  const videoPct = videoDuration ? Math.min(100, Math.round(watched * 100 / videoDuration)) : (activePlayback?.watch_percentage || selected?.watch_percentage || 0);
  // Final exam: at most one quiz per course is the final exam. Regular
  // quizzes stay inline below; the final is shown in its own section at
  // the end of the course and is taken only with camera monitoring.
  const regularQuizzes = quizzes.filter(quiz => !quiz.is_final);
  const finalExam = quizzes.find(quiz => quiz.is_final) || null;
  const requiredLessons = lessons.filter(lesson => lesson.is_required === true);
  const finalPool = requiredLessons.length > 0 ? requiredLessons : lessons;
  const finalDone = finalPool.filter(lesson => progress[lesson.id] === 100).length;
  // A course with no lessons must not unlock its final exam: with an empty
  // pool the learner could pass the final and still be refused a certificate
  // ('Complete every required lesson'). The final stays locked until at least
  // one required lesson exists and is complete.
  const finalUnlocked = finalExam !== null && finalPool.length > 0 && finalDone === finalPool.length;
  return <main className="learn-page">
    {preview && <p className="preview-banner" role="status"><strong>Instructor Learner view.</strong> You are seeing the complete enrolled-learner course experience in read-only preview. Videos and documents open normally; no enrollment, progress, attempt, assignment, or certificate record is created.</p>}
    <div className="learn-top">{preview ? <Link href="/instructor/courses">← My courses</Link> : <Link href={`/courses/${id}`}>← Course overview</Link>}<span>{course.title}</span><b>{preview ? 'Preview · read-only' : `${Object.values(progress).filter(value => value === 100).length} / ${lessons.length} complete`}</b></div>
    <div className={focusSession ? 'learn-layout focusing' : 'learn-layout'}>{!focusSession && <aside className="lesson-nav"><h3>Course contents</h3>
      {units.map(unit => <div key={unit.id}><p className="muted">{unit.title}</p>{unit.lessons.map((lesson,number) => <button className={selectedId === lesson.id ? 'selected' : ''} onClick={() => setSelectedId(lesson.id)} key={lesson.id}><i>{progress[lesson.id] === 100 ? '✓' : number+1}</i>{lesson.title}<small>{!preview && progress[lesson.id] === 100 ? 'Complete' : lesson.lesson_type}</small></button>)}</div>)}
      {!preview && <p><Link href="/certificates">Your certificates →</Link></p>}
    </aside>}<article className="lesson-content">{selected ? <>
      <span className="tag">Lesson {index+1} · {selected.lesson_type}</span><h1>{selected.title}</h1>
      {selected.content && <p className="lead" style={{whiteSpace:'pre-wrap'}}>{selected.content}</p>}
      {embed ? <div key={`player-wrap-${selected.id}`}><iframe id={`lesson-player-${selected.id}`} title={selected.title} src={embed} allow="fullscreen; encrypted-media; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation" style={{width:'100%',aspectRatio:'16 / 9',border:0,borderRadius:14}} allowFullScreen/><div className="video-progress"><div className="video-progress-head"><span>Video progress</span><b>{videoPct}% watched</b></div><div className="video-progress-track" role="progressbar" aria-valuenow={videoPct} aria-valuemin={0} aria-valuemax={100} aria-label="Video progress"><i className="video-progress-fill" style={{width:`${Math.max(videoPct, videoPct > 0 ? 2 : 0)}%`}} /><i className="video-progress-goal" /></div><p className="video-progress-text">{videoDuration ? <span>Resumes where you left off · </span> : null}Complete at {activePlayback?.completion_threshold ?? 90}% watched.</p></div></div> : selected.lesson_type === 'video' && safeLink(selected.video_url) && <p><a href={safeLink(selected.video_url)} target="_blank" rel="noopener noreferrer" className="text-link">Open lesson video ↗</a></p>}
      {!preview && selected.lesson_type === 'video' && <section className="panel" style={{padding:16,marginTop:16}}>
        {focusSession ? <>
          <div className="panel-head"><h2>Deep Focus · {focusSession.target_minutes}-minute session</h2><b style={{whiteSpace:'nowrap'}}>{formatRemaining(focusRemaining)} left</b></div>
          <p className="muted">Stay on this tab until the timer ends — the timer only counts while the video is playing and carries across lessons. Switching tabs, minimizing or closing ends the session with no badge.</p>
          {focusConfirmEnd ? <><p><b>End focus session?</b> You will not earn the badge.</p><button className="btn btn-primary" onClick={() => void endFocusNow()}>Yes, end session</button>{' '}<button className="btn btn-soft" onClick={() => setFocusConfirmEnd(false)}>Keep focusing</button></> : <button className="btn btn-soft" onClick={() => setFocusConfirmEnd(true)}>End session</button>}
        </> : <>
          <div className="panel-head"><h2>Deep Focus</h2></div>
          {focusPicker ? <><p>Choose your focus time. The session carries across lessons until the time is up.</p><button className="btn btn-primary" onClick={() => void startFocus(30)}>30 minutes</button>{' '}<button className="btn btn-primary" onClick={() => void startFocus(60)}>60 minutes</button>{' '}<button className="btn btn-soft" onClick={() => setFocusPicker(false)}>Cancel</button></> : <><p className="muted">Watch without distractions for 30 or 60 minutes. Finish the benchmark to earn a badge.</p><button className="btn btn-soft" onClick={() => {setFocusError(''); setFocusPicker(true);}}>Deep Focus</button></>}
          {focusError && <p className="form-error" role="alert">{focusError}</p>}
        </>}
      </section>}
      {focusNotice && <p role="status" className="muted">{focusNotice}</p>}
      {safeLink(selected.document_url) && <p><a href={safeLink(selected.document_url)} target="_blank" rel="noopener noreferrer" className="text-link">Open lesson document ↗</a></p>}
      {selected.lesson_type === 'coding' ? <section className="panel" style={{padding:20,marginTop:20}}><h2>Practice this lesson</h2><div className="field"><label htmlFor="coding-language">Execution language</label><select id="coding-language" disabled={preview} value={language} onChange={event => setLanguage(event.target.value)}><option value="71">Python 3</option><option value="63">JavaScript</option><option value="54">C++</option><option value="62">Java</option><option value="50">C</option><option value="60">Go</option><option value="73">Rust</option></select></div><div className="field"><label htmlFor="lesson-code">Source code</label><textarea id="lesson-code" readOnly={preview} rows={14} spellCheck={false} value={code} onChange={event => setCode(event.target.value)} style={{fontFamily:'monospace'}} maxLength={100000}/></div><button className="btn btn-primary" disabled={preview || saving || !code.trim()} onClick={runCode}>{preview ? 'Preview only — execution disabled' : saving ? 'Running…' : 'Run and check solution'}</button><p className="muted">An isolated execution service must be configured. A server error never counts as a passed solution.</p>{runnerResult && <pre className="code-output" style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{runnerResult}</pre>}</section> : <div className="lesson-actions"><button className="btn btn-soft" disabled={index <= 0} onClick={() => setSelectedId(lessons[index-1].id)}>← Previous</button><button className="btn btn-primary" disabled={saving} onClick={complete}>{preview ? 'Next lesson →' : saving ? 'Saving…' : 'Mark complete & continue →'}</button></div>}
      {preview ? <p className="muted">Preview only: watching this video does not save progress.</p> : <p className="muted">Video progress is tracked from playback — paused time is not counted. Coding completion is awarded by the server after a passing execution.</p>}
    </> : <LearnerEmpty>No lessons are available yet.</LearnerEmpty>}
    {notice && <p role="status" className="form-error">{notice}</p>}
    {regularQuizzes.map(quiz => {
      const monitored = quiz.is_monitored ?? Boolean(quiz.monitor_exam);
      return <section className="panel quiz-panel" style={{padding:24,marginTop:28}} key={quiz.id}>
        <h2>{quiz.title}</h2>
        <p className="muted">Pass mark: {quiz.pass_percentage}%{quiz.time_limit_minutes ? ` · ${quiz.time_limit_minutes} min limit` : ''}{quiz.attempts_allowed ? ` · ${quiz.attempts_allowed} attempt(s)` : ''}. Answers are graded by the server.</p>
        {preview ? <>
          <p className="muted">Preview only — learners {monitored ? 'take this quiz with AI camera monitoring after acknowledging the risk criteria popup' : 'answer below and submit'}; submission is disabled here.</p>
          {quiz.questions?.map(question => <fieldset key={question.id} disabled style={{border:'1px solid #eadfe3',padding:16,margin:'16px 0',borderRadius:12}}><legend>{question.question}</legend>{(['a','b','c','d'] as const).map(option => {const text = question[`option_${option}`];return text ? <label key={option} style={{display:'block',margin:'10px 0'}}><input type="radio" disabled name={`preview-quiz-${quiz.id}-question-${question.id}`} value={option}/> {text}</label> : null;})}</fieldset>)}
        </> : monitored ? (
          <Link className="btn btn-primary" href={`/exams/${quiz.id}/proctored`}>Take monitored quiz →</Link>
        ) : <>
          {quiz.questions?.map(question => <fieldset key={question.id} style={{border:'1px solid #eadfe3',padding:16,margin:'16px 0',borderRadius:12}}><legend>{question.question}</legend>{(['a','b','c','d'] as const).map(option => {const text = question[`option_${option}`];return text ? <label key={option} style={{display:'block',margin:'10px 0'}}><input type="radio" name={`quiz-${quiz.id}-question-${question.id}`} value={option} checked={answers[quiz.id]?.[String(question.id)] === option} onChange={() => setAnswers(old => ({...old,[quiz.id]:{...old[quiz.id],[String(question.id)]:option}}))}/> {text}</label> : null;})}</fieldset>)}
          <button className="btn btn-primary" disabled={saving || !quiz.questions?.length || quiz.questions.some(question => !answers[quiz.id]?.[String(question.id)])} onClick={() => submitQuiz(quiz)}>Submit quiz</button>
          {results[quiz.id] && <p role="status">{results[quiz.id].passed ? 'Passed' : 'Not yet passed'}: {results[quiz.id].score} / {results[quiz.id].total} ({Number(results[quiz.id].percentage).toFixed(1)}%)</p>}
        </>}
      </section>;
    })}
    {resources.length > 0 && <section className="panel" style={{padding:24,marginTop:28}}><h2>Learning resources</h2>{resources.filter(r => !r.lesson || r.lesson === selected?.id).map(r => <p key={r.id}><a href={r.download_url} target="_blank" rel="noopener noreferrer" className="text-link">{r.title}</a>{r.description ? ` — ${r.description}` : ''}</p>)}</section>}
    {assignments.length > 0 && assignments.map(a => <section className="panel" style={{padding:24,marginTop:28}} key={a.id}><h2>{a.title}</h2><p>{a.instructions}</p><p className="muted">{a.max_points} points{a.due_at ? ` · due ${new Date(a.due_at).toLocaleString()}` : ''} · {a.accepted_types === 'file' ? 'file upload' : a.accepted_types === 'text' ? 'text response' : 'file or text'}</p>{a.accepted_types !== 'file' && <div className="field"><label htmlFor={`asg-text-${a.id}`}>Your response</label><textarea id={`asg-text-${a.id}`} disabled={preview} rows={4} value={assignmentText[a.id] || ''} onChange={e => setAssignmentText(old => ({...old,[a.id]:e.target.value}))}/></div>}{!preview && a.accepted_types !== 'text' && <AssetUpload purpose="document" course={Number(id)} onUploaded={url => setAssignmentAsset(old => ({...old,[a.id]:url.match(/\/uploads\/([0-9a-f-]{36})\/content\//)?.[1] || ''}))} />}{assignmentAsset[a.id] && <p className="muted">File attached.</p>}<button className="btn btn-primary" disabled={preview || saving} onClick={() => void submitAssignment(a)}>{preview ? 'Preview only — submission disabled' : 'Submit assignment'}</button></section>)}
    {!preview && attempts.length > 0 && <section className="panel" style={{padding:24,marginTop:28}}><h2>Your quiz results</h2>{attempts.map(a => <div className="problem-row" key={a.id}><div><b>{a.quiz_title}</b><small className="muted">{a.score}/{a.total} ({Number(a.percentage).toFixed(1)}%) · {a.passed ? 'Passed' : 'Not passed'}</small></div><small className="muted">{a.created_at ? new Date(a.created_at).toLocaleDateString() : ''}</small></div>)}</section>}
    {finalExam && (() => {
      const finalMonitored = finalExam.is_monitored ?? (finalExam.monitor_exam === null || finalExam.monitor_exam === undefined ? true : finalExam.monitor_exam);
      return <section className="panel quiz-panel" style={{padding:24,marginTop:28}}>
        <h2>Final exam: {finalExam.title}</h2>
        <p className="muted">
          Pass mark: {finalExam.pass_percentage}%
          {finalExam.time_limit_minutes ? ` · ${finalExam.time_limit_minutes} min limit` : ''}
          {finalExam.attempts_allowed ? ` · ${finalExam.attempts_allowed} attempt(s) max` : ''}
          {finalMonitored ? ' · Camera & AI exam monitoring required' : ''}
          {' · Passing unlocks your certificate.'}
        </p>
        {preview ? <>
          <p className="muted">Preview only — learners unlock this final exam after completing required lessons{finalMonitored ? ', acknowledge the AI monitoring criteria popup, and take it with camera monitoring. A risk score of 60 or higher is not accepted; maximum three monitored chances' : ''}. Submission is disabled here.</p>
          {finalExam.questions?.map(question => <fieldset key={question.id} disabled style={{border:'1px solid #eadfe3',padding:16,margin:'16px 0',borderRadius:12}}><legend>{question.question}</legend>{(['a','b','c','d'] as const).map(option => {const text = question[`option_${option}`];return text ? <label key={option} style={{display:'block',margin:'10px 0'}}><input type="radio" disabled name={`preview-final-question-${question.id}`} value={option}/> {text}</label> : null;})}</fieldset>)}
        </> : finalUnlocked ? (
          finalMonitored ? (
            <>
              <p>All required lessons are complete — you can take the monitored final exam now.</p>
              <Link className="btn btn-primary" href={`/exams/${finalExam.id}/proctored`}>Take the final exam with camera monitoring →</Link>
            </>
          ) : (
            <>
              <p>All required lessons are complete — you can take the final exam below.</p>
              {finalExam.questions?.map(question => <fieldset key={question.id} style={{border:'1px solid #eadfe3',padding:16,margin:'16px 0',borderRadius:12}}><legend>{question.question}</legend>{(['a','b','c','d'] as const).map(option => {const text = question[`option_${option}`];return text ? <label key={option} style={{display:'block',margin:'10px 0'}}><input type="radio" name={`quiz-${finalExam.id}-question-${question.id}`} value={option} checked={answers[finalExam.id]?.[String(question.id)] === option} onChange={() => setAnswers(old => ({...old,[finalExam.id]:{...old[finalExam.id],[String(question.id)]:option}}))}/> {text}</label> : null;})}</fieldset>)}
              <button className="btn btn-primary" disabled={saving || !finalExam.questions?.length || finalExam.questions.some(question => !answers[finalExam.id]?.[String(question.id)])} onClick={() => submitQuiz(finalExam)}>Submit final exam</button>
              {results[finalExam.id] && <p role="status">{results[finalExam.id].passed ? 'Passed' : 'Not yet passed'}: {results[finalExam.id].score} / {results[finalExam.id].total} ({Number(results[finalExam.id].percentage).toFixed(1)}%)</p>}
            </>
          )
        ) : finalPool.length === 0 ? (
          <p role="status">Locked — this course has no lessons yet. The instructor needs to add lessons before the final exam can be taken.</p>
        ) : (
          <p role="status">Locked — complete {finalDone} of {finalPool.length} required lessons to unlock the final exam ({finalPool.length - finalDone} remaining).</p>
        )}
      </section>;
    })()}
    </article></div>
    {focusCongrats && <div role="dialog" aria-label="Deep Focus complete" style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.6)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:50,padding:20}}>
      <div className="panel" style={{padding:32,maxWidth:480,textAlign:'center'}}>
        <h2>Congratulations, you have completed your Deep Focus session</h2>
        <p>You earned the <b>{focusCongrats.target_minutes}-minute Deep Focus badge</b>{focusCongrats.count > 1 ? ` — ×${focusCongrats.count} completed` : ''}.</p>
        <p className="muted">Your badge is shown in Certificates &amp; Badges on your profile.</p>
        <button className="btn btn-primary" onClick={() => setFocusCongrats(null)}>Continue learning</button>
      </div>
    </div>}
  </main>;
}
