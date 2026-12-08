'use client';
import Link from 'next/link';
import {useEffect, useState} from 'react';
import {BookCheck, ClipboardList, Send, Trophy} from 'lucide-react';
import PortalShell from '../../components/PortalShell';
import DashboardHero from '../../components/DashboardHero';
import ReportBars from '../../components/ReportBars';
import VenusLoading from '../../components/VenusLoading';
import {api} from '../../lib/api';

type JudgeStats = {
  pending_courses: number;
  courses_reviewed: number;
  hackathons_awaiting_judging: number;
  hackathon_results_submitted: number;
};

function Bar({label, detail, value, max, tone}: {label: string; detail: string; value: number; max: number; tone: string}) {
  const width = max > 0 ? Math.max(value > 0 ? 4 : 0, value * 100 / max) : 0;
  return <div className={`portal-bar-row ${tone}`}>
    <div><b>{label}</b><small>{detail}</small></div>
    <div className="portal-bar-track" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}><i style={{width: `${width}%`}}/></div>
    <strong>{value}</strong>
  </div>;
}

export default function JudgeOverview() {
  const [stats, setStats] = useState<JudgeStats | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api<JudgeStats>('/dashboard/').then(setStats).catch(err => setError(err instanceof Error ? err.message : 'Could not load judge overview.'));
  }, []);

  const pendingCourses = stats?.pending_courses ?? 0;
  const coursesReviewed = stats?.courses_reviewed ?? 0;
  const hackathonsAwaiting = stats?.hackathons_awaiting_judging ?? 0;
  const resultsSubmitted = stats?.hackathon_results_submitted ?? 0;
  const waitingTotal = pendingCourses + hackathonsAwaiting;
  const completedTotal = coursesReviewed + resultsSubmitted;
  const workloadMax = Math.max(1, pendingCourses, hackathonsAwaiting);
  const completedMax = Math.max(1, coursesReviewed, resultsSubmitted);

  return <PortalShell title="Judge overview" role="Judge" eyebrow="Review and judging">
    {error && <div className="form-error" role="alert">{error}</div>}
    {!stats && !error ? <VenusLoading label="Loading judge overview…"/> : <div className="portal-dashboard">
      <DashboardHero title={pendingCourses > 0 ? `Congratulations — ${pendingCourses} item${pendingCourses === 1 ? '' : 's'} waiting for you.` : 'All caught up — nothing waiting for you.'} value={`${pendingCourses}`} valueLabel="courses awaiting your decision" note={`${coursesReviewed} course decision${coursesReviewed === 1 ? '' : 's'} recorded · ${hackathonsAwaiting} hackathon${hackathonsAwaiting === 1 ? '' : 's'} to judge · ${resultsSubmitted} result${resultsSubmitted === 1 ? '' : 's'} sent to Admin.`} ctaLabel="Open queue" ctaHref="/judge/courses" />
      <div className="portal-kpis">
        <div className="portal-kpi is-cyan"><small>Pending courses</small><div className="portal-kpi-row"><span className="portal-kpi-icon"><ClipboardList aria-hidden="true" size={27}/></span><div className="portal-kpi-value"><b>{pendingCourses}</b><p>Awaiting your decision</p></div></div></div>
        <div className="portal-kpi is-emerald"><small>Courses reviewed</small><div className="portal-kpi-row"><span className="portal-kpi-icon"><BookCheck aria-hidden="true" size={27}/></span><div className="portal-kpi-value"><b>{coursesReviewed}</b><p>Your recorded decisions</p></div></div></div>
        <div className="portal-kpi is-amber"><small>Hackathons to judge</small><div className="portal-kpi-row"><span className="portal-kpi-icon"><Trophy aria-hidden="true" size={27}/></span><div className="portal-kpi-value"><b>{hackathonsAwaiting}</b><p>Ended, result not sent</p></div></div></div>
        <div className="portal-kpi is-rose"><small>Results sent to admin</small><div className="portal-kpi-row"><span className="portal-kpi-icon"><Send aria-hidden="true" size={27}/></span><div className="portal-kpi-value"><b>{resultsSubmitted}</b><p>Admin publishes final results</p></div></div></div>
      </div>

      <div className="portal-dashboard-grid is-even">
        <section className="panel portal-panel">
          <div className="panel-head"><div><h2>Waiting for you</h2><p className="muted">{waitingTotal} item{waitingTotal === 1 ? '' : 's'} currently need attention.</p></div></div>
          <div className="portal-bars">
            <Bar label="Course reviews" detail="Pending judge decision" value={pendingCourses} max={workloadMax} tone="is-cyan"/>
            <Bar label="Hackathon judging" detail="Ended, result not sent" value={hackathonsAwaiting} max={workloadMax} tone="is-amber"/>
          </div>
          <div className="portal-queue-note"><p>Approve a course to publish it directly, reject it, or request changes with feedback.</p><Link className="btn btn-primary" href="/judge/courses">Open queue →</Link></div>
        </section>

        <section className="panel portal-panel">
          <div className="panel-head"><div><h2>Your completed work</h2><p className="muted">{completedTotal} recorded review and result action{completedTotal === 1 ? '' : 's'}.</p></div></div>
          <div className="portal-bars">
            <Bar label="Course decisions" detail="Approved, rejected or changes requested" value={coursesReviewed} max={completedMax} tone="is-emerald"/>
            <Bar label="Results sent" detail="Hackathon results handed to Admin" value={resultsSubmitted} max={completedMax} tone="is-rose"/>
          </div>
          <div className="portal-queue-note"><p>Score and rank participants, then send the judged result to Admin for publication.</p><Link className="btn btn-primary" href="/judge/hackathons">Judge submissions →</Link></div>
        </section>
      </div>
      <ReportBars title="Review report" subtitle="Your judging workload — one bar per queue." bars={[{label: 'Pending', value: pendingCourses, tone: 'is-cyan'}, {label: 'Reviewed', value: coursesReviewed, tone: 'is-emerald'}, {label: 'Hackathons', value: hackathonsAwaiting, tone: 'is-amber'}, {label: 'Sent', value: resultsSubmitted, tone: 'is-rose'}]} totalLabel="review actions in total" totalValue={`${waitingTotal + completedTotal}`} footer="Real counts from your judging queues. Hackathons are ended contests whose result has not been sent yet." />
    </div>}
  </PortalShell>;
}
