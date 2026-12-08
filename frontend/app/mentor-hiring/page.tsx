'use client';

import {FormEvent, useCallback, useEffect, useState} from 'react';
import Link from 'next/link';
import PortalShell from '../../components/PortalShell';
import AssetUpload from '../../components/AssetUpload';
import SuccessMessage from '../../components/SuccessMessage';
import {all, api, patch, post, type User} from '../../lib/api';
import {avatarSource, nameInitials} from '../../lib/avatar';
import {LearnerEmpty, LearnerLoading} from '../../components/LearnerStates';

type MentorSessionRating = {student_name: string; rating: number; comment: string; topic: string; created_at: string};
type MentorProfile = {id: number; user: number; mentor_name: string; mentor_email: string; mentor_picture?: string; mentor_title?: string; mentor_bio?: string; mentor_expertise?: string; qualifications: string; topics: string; hourly_rate: string; is_available: boolean; mentor_average_rating?: number | null; mentor_rating_count?: number; mentor_ratings?: MentorSessionRating[]};
type Offer = {id: number; session_request: number; mentor: number; mentor_name: string; hourly_rate: string; pricing_type: string; agreed_amount: string | null; proposed_time: string; message: string; status: string};
type SessionRequest = {id: number; student: number; student_name: string; topic: string; problem: string; tried: string; preferred_duration_hours: number; preferred_times: string[]; status: string; offers: Offer[]; created_at: string};
type Booking = {id: number; student: number; student_name: string; mentor: number; mentor_name: string; topic: string; duration_hours: number; hourly_rate: string; pricing_type: string; agreed_amount: string | null; total_fee: string; scheduled_at: string; started_at: string | null; ended_at: string | null; elapsed_minutes: number | null; meet_link: string; status: string; payment_status: string; rating: {rating: number; comment: string} | null};

const money = (value: string | number) => `Tk ${Number(value).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
const localTime = (value: string) => new Date(value).toLocaleString(undefined, {dateStyle: 'medium', timeStyle: 'short'});
const toIso = (value: string) => new Date(value).toISOString();
// Today's date in the learner's local time (YYYY-MM-DD) — the earliest bookable date.
const todayDate = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function MentorSessionRatingSummary({mentor, detailed = false}: {mentor: MentorProfile; detailed?: boolean}) {
  const count = mentor.mentor_rating_count || 0;
  const average = mentor.mentor_average_rating;
  return <div>
    <p className="mentor-card-detail"><b>Mentor session rating:</b> {count && average !== null && average !== undefined ? `★ ${Number(average).toFixed(1)} / 5 (${count} completed-session rating${count === 1 ? '' : 's'})` : 'No completed-session ratings yet.'}</p>
    <p className="muted">From learners who completed a mentor session — separate from course ratings.</p>
    {detailed && mentor.mentor_ratings?.length ? <div><h3>Session feedback</h3>{mentor.mentor_ratings.map((rating, index) => <p key={`${rating.student_name}-${rating.created_at}-${index}`}><b>{rating.student_name}</b> · ★ {rating.rating} / 5{rating.topic ? ` · ${rating.topic}` : ''}{rating.comment ? <><br/>“{rating.comment}”</> : null}</p>)}</div> : null}
  </div>;
}

function MentorAvatar({mentor, large = false}: {mentor: MentorProfile; large?: boolean}) {
  const [failed, setFailed] = useState(false);
  const src = avatarSource(mentor.mentor_picture);
  return <div className={`avatar${large ? ' large' : ''} mentor-avatar`}>
    {src && !failed
      ? <img src={src} alt={`${mentor.mentor_name} profile picture`} onError={() => setFailed(true)} />
      : nameInitials(mentor.mentor_name)}
  </div>;
}

export default function MentorHiring() {
  const [user, setUser] = useState<User | null>(null);
  const [tab, setTab] = useState<'browse' | 'requests' | 'sessions' | 'incoming' | 'profile'>('browse');
  const [selectedMentor, setSelectedMentor] = useState<MentorProfile | null>(null);
  const [ownAvatarFailed, setOwnAvatarFailed] = useState(false);
  const [mentors, setMentors] = useState<MentorProfile[]>([]);
  const [requests, setRequests] = useState<SessionRequest[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [myProfile, setMyProfile] = useState<MentorProfile | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [bookingForms, setBookingForms] = useState<Record<number, {topic: string; duration: string; whenDate: string; whenTime: string}>>({});
  const [requestForm, setRequestForm] = useState({topic: '', problem: '', tried: '', duration: '1', times: ''});
  const [offerForms, setOfferForms] = useState<Record<number, {whenDate: string; whenTime: string; rate: string; message: string; pricing: 'hourly' | 'fixed'; amount: string}>>({});
  const [profileForm, setProfileForm] = useState({qualifications: '', topics: '', rate: '', isAvailable: true});
  const [meetLinks, setMeetLinks] = useState<Record<number, string>>({});
  const [ratingForms, setRatingForms] = useState<Record<number, {rating: string; comment: string}>>({});
  const [joined, setJoined] = useState<Record<number, boolean>>({});
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => { const timer = window.setInterval(() => setNowMs(Date.now()), 1000); return () => window.clearInterval(timer); }, []);
  useEffect(() => {
    if (tab !== 'sessions') return;
    const timer = window.setInterval(async () => {
      try { setBookings(await all<Booking>('/mentor-hiring/bookings/')); } catch { /* Keep the last loaded sessions; the next refresh retries. */ }
    }, 10000);
    return () => window.clearInterval(timer);
  }, [tab]);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const me = await api<User>('/auth/me/');
      setUser(me);
      const [profiles, reqs, sessions] = await Promise.all([
        all<MentorProfile>('/mentor-hiring/mentors/'),
        all<SessionRequest>('/mentor-hiring/requests/'),
        all<Booking>('/mentor-hiring/bookings/'),
      ]);
      setMentors(profiles.filter(item => item.is_available));
      setMyProfile(profiles.find(item => item.user === me.id) || null);
      setRequests(reqs); setBookings(sessions);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not load mentor hiring.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const isMentor = user?.role === 'instructor';
  // Instructors open on their incoming student requests, not the browse list.
  useEffect(() => { if (isMentor && tab === 'browse') setTab('incoming'); }, [isMentor, tab]);
  useEffect(() => {
    if (myProfile) setProfileForm({
      qualifications: myProfile.qualifications || '',
      topics: myProfile.topics || '',
      rate: String(myProfile.hourly_rate),
      isAvailable: myProfile.is_available,
    });
  }, [myProfile?.id]);

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true); setError(''); setNotice('');
    try { await action(); setNotice(success); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : 'The request could not be completed.'); }
    finally { setBusy(false); }
  }

  const elapsedText = (startedAt: string | null, endedAt: string | null) => {
    if (!startedAt) return '';
    const end = endedAt ? new Date(endedAt).getTime() : nowMs;
    const seconds = Math.max(0, Math.floor((end - new Date(startedAt).getTime()) / 1000));
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return hours > 0 ? `${hours}h ${minutes}m ${secs}s` : `${minutes}m ${secs}s`;
  };

  async function endSession(session: Booking) {
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await post<{elapsed_minutes: number; total_fee: string; platform_deduction: string; credited_to_mentor: string}>(`/mentor-hiring/bookings/${session.id}/end/`, {});
      setNotice(`Session ended after ${result.elapsed_minutes} min. Final fare ${money(result.total_fee)} — the mentor receives the full ${money(result.credited_to_mentor)} when you pay.`);
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : 'The session could not be ended.'); }
    finally { setBusy(false); }
  }

  async function book(event: FormEvent, mentor: MentorProfile) {
    event.preventDefault();
    const form = bookingForms[mentor.id] || {topic: '', duration: '1', whenDate: '', whenTime: ''};
    if (!form.topic || !form.whenDate || !form.whenTime) { setError('Add a topic, pick a date and pick a time before booking.'); return; }
    const when = `${form.whenDate}T${form.whenTime}`;
    if (new Date(when).getTime() <= Date.now()) { setError('Pick a time in the future.'); return; }
    await run(() => post('/mentor-hiring/bookings/', {mentor: mentor.user, topic: form.topic, duration_hours: Number(form.duration), scheduled_at: toIso(when)}), 'Booking request sent. It stays pending until the mentor accepts it — the Meet link appears here once they set it.');
    setSelectedMentor(null);
  }

  async function createRequest(event: FormEvent) {
    event.preventDefault();
    await run(() => post('/mentor-hiring/requests/', {topic: requestForm.topic, problem: requestForm.problem, tried: requestForm.tried, preferred_duration_hours: Number(requestForm.duration), preferred_times: requestForm.times ? requestForm.times.split(',').map(item => item.trim()).filter(Boolean) : []}), 'Your session request is on the board. Mentors can now make offers.');
    setRequestForm({topic: '', problem: '', tried: '', duration: '1', times: ''});
  }

  async function makeOffer(event: FormEvent, request: SessionRequest) {
    event.preventDefault();
    const form = offerForms[request.id] || {whenDate: '', whenTime: '', rate: '', message: '', pricing: 'hourly', amount: ''};
    if (!form.whenDate || !form.whenTime) { setError('Pick a date and a time for your offer.'); return; }
    const when = `${form.whenDate}T${form.whenTime}`;
    if (new Date(when).getTime() <= Date.now()) { setError('Pick a time in the future.'); return; }
    const body: Record<string, unknown> = {session_request: request.id, proposed_time: toIso(when), message: form.message, pricing_type: form.pricing};
    if (form.rate) body.hourly_rate = form.rate;
    if (form.pricing === 'fixed') {
      if (!form.amount || Number(form.amount) <= 0) { setError('A fixed-price offer needs an agreed amount above zero.'); return; }
      body.agreed_amount = form.amount;
    }
    await run(() => post('/mentor-hiring/offers/', body), 'Offer sent to the learner.');
  }

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    const body = {qualifications: profileForm.qualifications, topics: profileForm.topics, hourly_rate: profileForm.rate, is_available: profileForm.isAvailable};
    if (myProfile) {
      await run(() => patch(`/mentor-hiring/mentors/${myProfile.id}/`, body), 'Your mentor profile has been updated.');
    } else {
      await run(() => post('/mentor-hiring/mentors/', body), 'Your mentor profile is live in Browse Mentors.');
    }
  }

  function pictureUploaded(url: string) {
    setOwnAvatarFailed(false);
    setUser(current => current ? {...current, profile_pic: url} : current);
    setMyProfile(current => current ? {...current, mentor_picture: url} : current);
    setMentors(current => current.map(mentor => mentor.user === user?.id ? {...mentor, mentor_picture: url} : mentor));
    setNotice('Your profile picture has been updated.');
  }

  const bookingTotal = (mentor: MentorProfile) => Number(mentor.hourly_rate) * Number((bookingForms[mentor.id]?.duration) || '1');
  const incoming = bookings.filter(session => session.mentor === user?.id && session.status === 'pending');

  return <PortalShell title={isMentor ? 'My mentoring' : 'Mentor hiring'} eyebrow="1-to-1 sessions">
    {loading ? <LearnerLoading label="Loading mentor hiring…"/> : <>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <SuccessMessage>{notice}</SuccessMessage>}
      <div className="tabs" role="tablist">
        {isMentor && <button type="button" className={tab === 'incoming' ? 'active' : ''} onClick={() => setTab('incoming')}>Incoming requests{incoming.length ? ` (${incoming.length})` : ''}</button>}
        {!isMentor && <button type="button" className={tab === 'browse' ? 'active' : ''} onClick={() => setTab('browse')}>Browse mentors</button>}
        <button type="button" className={tab === 'sessions' ? 'active' : ''} onClick={() => setTab('sessions')}>My sessions</button>
        <button type="button" className={tab === 'requests' ? 'active' : ''} onClick={() => setTab('requests')}>Session requests</button>
        {isMentor && <button type="button" className={tab === 'profile' ? 'active' : ''} onClick={() => setTab('profile')}>My profile</button>}
      </div>

      {tab === 'browse' && <>
        {selectedMentor && (() => { const mentor = selectedMentor; const form = bookingForms[mentor.id] || {topic: '', duration: '1', whenDate: '', whenTime: ''}; return <section className="panel form-panel"><div className="panel-head"><div className="mentor-heading"><MentorAvatar mentor={mentor} large/><h2>Request {mentor.mentor_name}</h2></div><span className="tag">{money(mentor.hourly_rate)} / hour</span></div>
          <p><b>Expertise:</b> {mentor.topics || mentor.mentor_expertise || 'Not listed yet.'}</p>
          <p><b>Education &amp; qualifications:</b> {mentor.qualifications || 'Not listed yet.'}</p>
          <p className="muted">{mentor.is_available ? 'Available for sessions' : 'Not available right now'}</p>
          <MentorSessionRatingSummary mentor={mentor} detailed/>
          <form onSubmit={event => book(event, mentor)}>
            <div className="field"><label>Topic you need help with</label><input required value={form.topic} onChange={e => setBookingForms({...bookingForms, [mentor.id]: {...form, topic: e.target.value}})}/></div>
            <div className="field"><label>Duration</label><select value={form.duration} onChange={e => setBookingForms({...bookingForms, [mentor.id]: {...form, duration: e.target.value}})}><option value="1">1 hour</option><option value="2">2 hours</option></select></div>
            <div className="form-grid">
              <div className="field"><label>Date</label><input type="date" required min={todayDate()} value={form.whenDate} onChange={e => setBookingForms({...bookingForms, [mentor.id]: {...form, whenDate: e.target.value, whenTime: ''}})}/></div>
              <div className="field"><label>Time (your local time)</label><input type="time" required disabled={!form.whenDate} value={form.whenTime} onChange={e => setBookingForms({...bookingForms, [mentor.id]: {...form, whenTime: e.target.value}})}/></div>
            </div>
            <p><b>Wallet cost: {money(bookingTotal(mentor))}</b> <span className="muted">({money(mentor.hourly_rate)} × {form.duration}h — paid from your Finance balance only after the session)</span></p>
            <div className="actions"><button className="btn btn-primary" disabled={busy}>Confirm request</button><button type="button" className="btn btn-ghost" onClick={() => setSelectedMentor(null)}>Back to mentors</button></div>
          </form></section>; })()}
        <div className="cards mentor-cards">
          {mentors.filter(mentor => mentor.user !== user?.id).map(mentor => <article className="course-card mentor-card" key={mentor.id}><div className="course-body mentor-card-body">
            <div className="mentor-card-head"><MentorAvatar mentor={mentor} large/><span className="tag">{money(mentor.hourly_rate)} / hour</span></div>
            <h3 className="mentor-card-name">{mentor.mentor_name}</h3>
            <p className="mentor-card-detail"><b>Education &amp; qualifications:</b> {mentor.qualifications || 'Not listed yet.'}</p>
            <p className="mentor-card-detail"><b>Expertise:</b> {mentor.topics || mentor.mentor_expertise || 'Not listed yet.'}</p>
            <MentorSessionRatingSummary mentor={mentor}/>
            <div className="mentor-card-actions"><Link href={`/instructors/${mentor.user}`} className="btn btn-ghost">View profile</Link>{user?.role === 'learner' && <button className="btn btn-primary" onClick={() => setSelectedMentor(mentor)}>Request</button>}</div>
          </div></article>)}
        </div>
        {!mentors.length && <LearnerEmpty>No mentors are available yet.</LearnerEmpty>}
      </>}

      {tab === 'profile' && isMentor && <section className="panel form-panel">
        <div className="panel-head"><h2>{myProfile ? 'Your mentor profile' : 'Create your mentor profile'}</h2></div>
        <div className="mentor-profile-picture">
          <div className="avatar large mentor-avatar">
            {(() => { const src = avatarSource(myProfile?.mentor_picture || user?.profile_pic); return src && !ownAvatarFailed ? <img src={src} alt="Your profile picture" onError={() => setOwnAvatarFailed(true)} /> : nameInitials(user?.full_name || 'Mentor'); })()}
          </div>
          <div>
            <h3>Profile picture</h3>
            <p className="muted">Learners will see this picture in Mentor Hiring and on your full profile.</p>
            <AssetUpload purpose="avatar" label={(myProfile?.mentor_picture || user?.profile_pic) ? 'Change profile picture' : 'Upload profile picture'} onUploaded={pictureUploaded}/>
          </div>
        </div>
        <form onSubmit={saveProfile}>
          <div className="field"><label htmlFor="topics">Expertise / topics</label><input id="topics" required maxLength={500} value={profileForm.topics} onChange={e => setProfileForm({...profileForm, topics: e.target.value})}/></div>
          <div className="field"><label htmlFor="qualifications">Education &amp; qualifications</label><textarea id="qualifications" rows={3} required value={profileForm.qualifications} onChange={e => setProfileForm({...profileForm, qualifications: e.target.value})}/></div>
          <div className="field"><label htmlFor="rate">Hourly rate (Tk)</label><input id="rate" type="number" min="1" step="0.01" required value={profileForm.rate} onChange={e => setProfileForm({...profileForm, rate: e.target.value})}/></div>
          <div className="field"><label><input type="checkbox" checked={profileForm.isAvailable} onChange={e => setProfileForm({...profileForm, isAvailable: e.target.checked})}/> Available for sessions</label></div>
          <button className="btn btn-primary" disabled={busy}>{myProfile ? 'Save profile' : 'Publish profile'}</button>
        </form>
      </section>}

      {tab === 'incoming' && isMentor && <div className="learning-list">
        <p className="muted">Student requests waiting for you. Accept one and it moves to My sessions, where you add the Google Meet link.</p>
        {incoming.map(session => <section className="panel" key={session.id}>
          <div className="panel-head"><h2>{session.topic}</h2><span className="tag">{session.status} · {session.payment_status}</span></div>
          <p className="muted">Learner: {session.student_name} · {localTime(session.scheduled_at)} (your local time) · {session.duration_hours}h · Total {money(session.total_fee)} ({session.pricing_type === 'fixed' ? `Fixed ${money(session.agreed_amount || 0)}` : `${money(session.hourly_rate)} / hour`})</p>
          <p className="muted">Wallet payment: {session.payment_status === 'paid' ? 'Paid' : session.payment_status === 'refunded' ? 'Refunded' : 'Unpaid — the learner pays from their Finance balance after the session.'}</p>
          <div className="actions">
            <button className="btn btn-primary" disabled={busy} onClick={() => run(() => post(`/mentor-hiring/bookings/${session.id}/confirm/`, {}), 'Request accepted. Add the Meet link in My sessions.')}>Accept request</button>
            <button className="btn btn-ghost" disabled={busy} onClick={() => run(() => post(`/mentor-hiring/bookings/${session.id}/cancel/`, {}), 'Request cancelled. No fee is charged.')}>Decline</button>
          </div>
        </section>)}
        {!incoming.length && <LearnerEmpty>No incoming requests. New booking requests from learners will appear here.</LearnerEmpty>}
      </div>}

      {tab === 'requests' && <>
        {user?.role === 'learner' && <section className="panel form-panel"><div className="panel-head"><h2>Post what you are stuck on</h2></div>
          <form onSubmit={createRequest}>
            <div className="field"><label htmlFor="req-topic">Topic</label><input id="req-topic" required maxLength={200} value={requestForm.topic} onChange={e => setRequestForm({...requestForm, topic: e.target.value})} placeholder="e.g. Backtracking"/></div>
            <div className="field"><label htmlFor="req-problem">What are you stuck on?</label><textarea id="req-problem" rows={3} required value={requestForm.problem} onChange={e => setRequestForm({...requestForm, problem: e.target.value})}/></div>
            <div className="field"><label htmlFor="req-tried">What have you tried?</label><textarea id="req-tried" rows={2} value={requestForm.tried} onChange={e => setRequestForm({...requestForm, tried: e.target.value})}/></div>
            <div className="form-grid">
              <div className="field"><label htmlFor="req-duration">Preferred duration</label><select id="req-duration" value={requestForm.duration} onChange={e => setRequestForm({...requestForm, duration: e.target.value})}><option value="1">1 hour</option><option value="2">2 hours</option></select></div>
              <div className="field"><label htmlFor="req-times">Preferred times (comma separated)</label><input id="req-times" value={requestForm.times} onChange={e => setRequestForm({...requestForm, times: e.target.value})} placeholder="Saturday 10:00, Sunday 18:00"/></div>
            </div>
            <button className="btn btn-primary" disabled={busy}>Post request</button>
          </form></section>}
        <div className="learning-list" style={{marginTop: 20}}>
          {requests.map(request => <section className="panel" key={request.id}>
            <div className="panel-head"><h2>{request.topic}</h2><span className="tag">{request.status}</span></div>
            <p>{request.problem}</p>
            {request.tried && <p className="muted"><b>Tried:</b> {request.tried}</p>}
            <p className="muted">By {request.student_name} · {request.preferred_duration_hours} hour{request.preferred_duration_hours === 1 ? '' : 's'}{request.preferred_times?.length ? ` · Prefers: ${request.preferred_times.join(', ')}` : ''}</p>
            {request.offers?.length > 0 && <div>{request.offers.map(offer => <div className="activity-row" key={offer.id}><i>✦</i><span><b>{offer.mentor_name}</b> — {offer.pricing_type === 'fixed' ? `Fixed ${money(offer.agreed_amount || 0)} total` : `${money(offer.hourly_rate)} / hour · total ${money(Number(offer.hourly_rate) * request.preferred_duration_hours)}`} · {localTime(offer.proposed_time)}<small>{offer.message || 'No message'} · {offer.status}</small></span>
              {user?.role === 'learner' && request.status === 'open' && offer.status === 'pending' && <button className="btn btn-soft" disabled={busy} onClick={() => run(() => post(`/mentor-hiring/offers/${offer.id}/accept/`, {}), 'Offer accepted — your session is booked. See My sessions.')}>Accept offer</button>}
            </div>)}</div>}
            {isMentor && request.status === 'open' && request.student !== user?.id && (() => { const form = offerForms[request.id] || {whenDate: '', whenTime: '', rate: myProfile ? String(myProfile.hourly_rate) : '', message: '', pricing: 'hourly', amount: ''}; return <form onSubmit={event => makeOffer(event, request)}>
              <div className="form-grid">
                <div className="field"><label>Date</label><input type="date" required min={todayDate()} value={form.whenDate} onChange={e => setOfferForms({...offerForms, [request.id]: {...form, whenDate: e.target.value, whenTime: ''}})}/></div>
                <div className="field"><label>Time (your local time)</label><input type="time" required disabled={!form.whenDate} value={form.whenTime} onChange={e => setOfferForms({...offerForms, [request.id]: {...form, whenTime: e.target.value}})}/></div>
              </div>
              <div className="form-grid">
                <div className="field"><label>Hourly rate (Tk)</label><input type="number" min="1" step="0.01" value={form.rate} onChange={e => setOfferForms({...offerForms, [request.id]: {...form, rate: e.target.value}})}/></div>
                <div className="field"><label>Pricing</label><select value={form.pricing} onChange={e => setOfferForms({...offerForms, [request.id]: {...form, pricing: e.target.value as 'hourly' | 'fixed'}})}><option value="hourly">Hourly</option><option value="fixed">Fixed amount</option></select></div>
                {form.pricing === 'fixed' && <div className="field"><label>Agreed fixed amount (Tk)</label><input type="number" min="1" step="0.01" required value={form.amount} onChange={e => setOfferForms({...offerForms, [request.id]: {...form, amount: e.target.value}})}/></div>}
              </div>
              <div className="field"><label>Message</label><input value={form.message} onChange={e => setOfferForms({...offerForms, [request.id]: {...form, message: e.target.value}})}/></div>
              <button className="btn btn-soft" disabled={busy}>Offer to teach</button>
            </form>; })()}
          </section>)}
          {!requests.length && <LearnerEmpty>No session requests to show.</LearnerEmpty>}
        </div>
      </>}

      {tab === 'sessions' && <div className="learning-list">
        <p className="muted">Session fees are paid from your <Link href="/finance"><b>Finance</b></Link> balance after the session. The full fee goes to the mentor.</p>
        {bookings.map(session => { const mine = session.student === user?.id; const rating = ratingForms[session.id] || {rating: '5', comment: ''}; return <section className="panel" key={session.id}>
          <div className="panel-head"><h2>{session.topic}</h2><span className="tag">{session.status} · {session.payment_status}</span></div>
          <p className="muted">{mine ? `Mentor: ${session.mentor_name}` : `Learner: ${session.student_name}`} · {localTime(session.scheduled_at)} (your local time) · {session.duration_hours}h · Total {money(session.total_fee)} ({session.pricing_type === 'fixed' ? `Fixed ${money(session.agreed_amount || 0)}` : `${money(session.hourly_rate)} / hour`})</p>
          {mine && session.status === 'live' && (joined[session.id] ? <p role="status"><b>You are in the class</b> · {elapsedText(session.started_at, session.ended_at)}</p> : <p><a className="btn btn-primary" href={session.meet_link} target="_blank" rel="noreferrer" onClick={() => setJoined({...joined, [session.id]: true})}>Join now</a></p>)}
          {mine && session.status === 'confirmed' && session.meet_link && <p><a className="btn btn-primary" href={session.meet_link} target="_blank" rel="noreferrer">Join Google Meet</a></p>}
          {mine && session.status === 'confirmed' && !session.meet_link && <p className="muted">Waiting for your mentor to add the Google Meet link.</p>}
          {!mine && (session.meet_link ? <p><a className="btn btn-primary" href={session.meet_link} target="_blank" rel="noreferrer">Join Google Meet</a></p> : <p className="muted">Add the Google Meet link below — the session cannot start without it.</p>)}
          {!mine && session.status === 'live' && <p role="status"><b>Class in progress</b> · {elapsedText(session.started_at, session.ended_at)}</p>}
          {session.status === 'completed' && session.started_at && <p className="muted">Class lasted {elapsedText(session.started_at, session.ended_at)} · Final fare {money(session.total_fee)} — the mentor receives the full amount when paid.</p>}
          <div className="actions">
            {!mine && session.status === 'pending' && <button className="btn btn-primary" disabled={busy} onClick={() => run(() => post(`/mentor-hiring/bookings/${session.id}/confirm/`, {}), 'Booking confirmed.')}>Confirm booking</button>}
            {!mine && session.status === 'confirmed' && <button className="btn btn-primary" disabled={busy} onClick={() => run(() => post(`/mentor-hiring/bookings/${session.id}/start/`, {}), 'Session started — the learner can now join.')}>Start session</button>}
            {!mine && session.status === 'live' && <button className="btn btn-primary" disabled={busy} onClick={() => endSession(session)}>End session</button>}
            {session.status === 'confirmed' && <button className="btn btn-soft" disabled={busy} onClick={() => run(() => post(`/mentor-hiring/bookings/${session.id}/complete/`, {}), 'Session marked completed.')}>Mark completed</button>}
            {(session.status === 'pending' || session.status === 'confirmed') && <button className="btn btn-ghost" disabled={busy} onClick={() => run(() => post(`/mentor-hiring/bookings/${session.id}/cancel/`, {}), 'Session cancelled. No fee is charged.')}>Cancel</button>}
            {mine && session.status === 'completed' && session.payment_status === 'unpaid' && <button className="btn btn-primary" disabled={busy} onClick={() => run(() => post(`/mentor-hiring/bookings/${session.id}/pay/`, {}), 'Paid. The full amount was credited to your mentor.')}>Pay {money(session.total_fee)} from Finance</button>}
          </div>
          {!mine && session.status !== 'cancelled' && <div className="field"><label>Google Meet link</label><div className="searchbar"><input type="url" placeholder="https://meet.google.com/…" value={meetLinks[session.id] ?? session.meet_link ?? ''} onChange={e => setMeetLinks({...meetLinks, [session.id]: e.target.value})}/><button className="btn btn-soft" disabled={busy} onClick={() => run(() => patch(`/mentor-hiring/bookings/${session.id}/`, {meet_link: meetLinks[session.id] || ''}), 'Meeting link saved.')}>Save link</button></div></div>}
          {mine && session.status === 'completed' && !session.rating && <form onSubmit={event => { event.preventDefault(); run(() => post('/mentor-hiring/ratings/', {session: session.id, rating: Number(rating.rating), comment: rating.comment}), 'Thanks — your rating was recorded.'); }}>
            <div className="form-grid">
              <div className="field"><label>Rate this session</label><select value={rating.rating} onChange={e => setRatingForms({...ratingForms, [session.id]: {...rating, rating: e.target.value}})}><option value="5">5 — Excellent</option><option value="4">4 — Good</option><option value="3">3 — Okay</option><option value="2">2 — Poor</option><option value="1">1 — Very poor</option></select></div>
              <div className="field"><label>Comment (optional)</label><input value={rating.comment} onChange={e => setRatingForms({...ratingForms, [session.id]: {...rating, comment: e.target.value}})}/></div>
            </div>
            <button className="btn btn-soft" disabled={busy}>Submit rating</button>
          </form>}
          {session.rating && <p className="muted">Rated {session.rating.rating} / 5{session.rating.comment ? ` — “${session.rating.comment}”` : ''}</p>}
        </section>; })}
        {!bookings.length && <LearnerEmpty>No sessions yet. Book from Browse mentors or accept an offer on the request board.</LearnerEmpty>}
      </div>}
    </>}
  </PortalShell>;
}
