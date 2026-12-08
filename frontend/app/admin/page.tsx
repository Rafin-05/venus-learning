'use client';

import Link from 'next/link';
import {BookOpen, Clock3, LifeBuoy, Wallet} from 'lucide-react';
import VenusLoading from '../../components/VenusLoading';
import DashboardHero from '../../components/DashboardHero';
import ReportBars from '../../components/ReportBars';
import {AdminPage, useCollection, Notice} from './_components';

const money = (value: number) => `Tk ${value.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;

function Bar({label, detail, value, max, tone, display}: {label: string; detail?: string; value: number; max: number; tone: string; display?: string}) {
  const width = max > 0 ? Math.max(value > 0 ? 4 : 0, value * 100 / max) : 0;
  return <div className={`portal-bar-row ${tone}`}>
    <div><b>{label}</b>{detail && <small>{detail}</small>}</div>
    <div className="portal-bar-track" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}><i style={{width: `${width}%`}}/></div>
    <strong>{display ?? value}</strong>
  </div>;
}

export default function Admin() {
  const {data: courses, loading, error} = useCollection<any>('/staff/courses/');
  const {data: issues, loading: issuesLoading, error: issuesError} = useCollection<any>('/staff/issues/');
  const {data: topups, loading: topupsLoading, error: topupsError} = useCollection<any>('/finance/top-ups/');
  const {data: withdrawals, loading: withdrawalsLoading, error: withdrawalsError} = useCollection<any>('/finance/withdrawals/');

  const pending = courses.filter(c => c.status === 'pending');
  const approved = courses.filter(c => c.status === 'approved');
  const draft = courses.filter(c => c.status === 'draft');
  const rejected = courses.filter(c => c.status === 'rejected');
  const openIssues = issues.filter((issue: any) => issue.status === 'open' || issue.status === 'in_progress');
  const pendingTopups = topups.filter((t: any) => t.status === 'pending');
  const pendingWithdrawals = withdrawals.filter((w: any) => w.status === 'pending');
  const financeQueueCount = pendingTopups.length + pendingWithdrawals.length;
  const financeQueueAmount = [...pendingTopups, ...pendingWithdrawals].reduce((sum: number, row: any) => sum + Number(row.amount || 0), 0);
  const courseStatusMax = Math.max(1, approved.length, pending.length, draft.length, rejected.length);
  const financeMax = Math.max(1, pendingTopups.length, pendingWithdrawals.length);
  const categories: [string, string, string][] = [
    ['payment', 'Payment', 'is-amber'],
    ['mentor_session', 'Mentor session', 'is-violet'],
    ['course_lesson', 'Course or lesson', 'is-cyan'],
    ['account', 'Account', 'is-emerald'],
    ['technical', 'Technical problem', 'is-rose'],
    ['other', 'Other', 'is-slate'],
  ];
  const categoryCounts = categories.map(([key, label, tone]) => ({
    key, label, tone,
    value: issues.filter((issue: any) => (issue.category || 'other') === key).length,
  }));
  const categoryMax = Math.max(1, ...categoryCounts.map(item => item.value));
  const isLoading = loading || issuesLoading || topupsLoading || withdrawalsLoading;

  return <AdminPage title="Admin overview" eyebrow="Live operations">
    {isLoading && <VenusLoading label="Loading admin overview…"/>}
    <div className="portal-dashboard">
      <DashboardHero title="Congratulations — the platform is live." value={`${pending.length}`} valueLabel="courses awaiting judge review" note={`${openIssues.length} open support issue${openIssues.length === 1 ? '' : 's'} · ${money(financeQueueAmount)} across ${financeQueueCount} finance request${financeQueueCount === 1 ? '' : 's'} awaiting review · ${courses.length} courses in total.`} ctaLabel="Review courses" ctaHref="/admin/courses" />
      <div className="portal-kpis">
        <div className="portal-kpi is-cyan"><small>Total courses</small><div className="portal-kpi-row"><span className="portal-kpi-icon"><BookOpen aria-hidden="true" size={27}/></span><div className="portal-kpi-value"><b>{courses.length}</b><p>{approved.length} approved and live</p></div></div></div>
        <div className="portal-kpi is-amber"><small>Pending courses</small><div className="portal-kpi-row"><span className="portal-kpi-icon"><Clock3 aria-hidden="true" size={27}/></span><div className="portal-kpi-value"><b>{pending.length}</b><p>Awaiting judge review</p></div></div></div>
        <div className="portal-kpi is-rose"><small>Open support issues</small><div className="portal-kpi-row"><span className="portal-kpi-icon"><LifeBuoy aria-hidden="true" size={27}/></span><div className="portal-kpi-value"><b>{openIssues.length}</b><p>{issues.length} issue{issues.length === 1 ? '' : 's'} loaded in total</p></div></div></div>
        <div className="portal-kpi is-emerald"><small>Finance queue</small><div className="portal-kpi-row"><span className="portal-kpi-icon"><Wallet aria-hidden="true" size={27}/></span><div className="portal-kpi-value"><b className="is-money">{money(financeQueueAmount)}</b><p>{financeQueueCount} request{financeQueueCount === 1 ? '' : 's'} awaiting review</p></div></div></div>
      </div>

      <div className="portal-dashboard-grid is-three">
        <section className="panel portal-panel">
          <div className="panel-head"><div><h2>Course status</h2><p className="muted">All courses by review state.</p></div><Link href="/admin/courses">View →</Link></div>
          <Notice error={error}/>
          {!error && <div className="portal-bars">
            <Bar label="Approved" value={approved.length} max={courseStatusMax} tone="is-emerald"/>
            <Bar label="Pending judge" value={pending.length} max={courseStatusMax} tone="is-amber"/>
            <Bar label="Draft" value={draft.length} max={courseStatusMax} tone="is-violet"/>
            <Bar label="Rejected" value={rejected.length} max={courseStatusMax} tone="is-rose"/>
          </div>}
        </section>

        <ReportBars title="Support report" subtitle="Open and in-progress issues by category — one bar per category." bars={categoryCounts.map(item => ({label: item.label.split(' ')[0], value: item.value, tone: item.tone}))} totalLabel="issues in total" totalValue={`${issues.length}`} legend={categoryCounts.map(item => ({label: item.label, detail: `${item.value} issue${item.value === 1 ? '' : 's'}`}))} footer="Real issue counts from the support queue." />

        <section className="panel portal-panel">
          <div className="panel-head"><div><h2>Finance queue</h2><p className="muted">Requests waiting for admin review.</p></div><Link href="/admin/finance">Open →</Link></div>
          <Notice error={topupsError || withdrawalsError}/>
          {!(topupsError || withdrawalsError) && <div className="portal-bars">
            <Bar label="Top-ups" detail={money(pendingTopups.reduce((sum: number, row: any) => sum + Number(row.amount || 0), 0))} value={pendingTopups.length} max={financeMax} tone="is-cyan"/>
            <Bar label="Withdrawals" detail={money(pendingWithdrawals.reduce((sum: number, row: any) => sum + Number(row.amount || 0), 0))} value={pendingWithdrawals.length} max={financeMax} tone="is-amber"/>
          </div>}
        </section>
      </div>

      <section className="panel portal-panel">
        <div className="panel-head"><div><h2>Course status share</h2><p className="muted">Every course, by review state.</p></div></div>
        <div className="portal-donut-layout"><div className="portal-donut" role="img" aria-label={`${approved.length} approved, ${pending.length} pending, ${draft.length} draft and ${rejected.length} rejected courses`} style={{background: courses.length ? `conic-gradient(#10b981 0 ${approved.length * 100 / courses.length}%, #f59e0b ${approved.length * 100 / courses.length}% ${(approved.length + pending.length) * 100 / courses.length}%, #8b5cf6 ${(approved.length + pending.length) * 100 / courses.length}% ${(approved.length + pending.length + draft.length) * 100 / courses.length}%, #f43f5e ${(approved.length + pending.length + draft.length) * 100 / courses.length}% 100%)` : '#334155'}}><div><b>{courses.length}</b><small>Courses</small></div></div><ul className="portal-legend"><li><span className="is-emerald" />Approved<b>{approved.length}</b></li><li><span className="is-amber" />Pending judge<b>{pending.length}</b></li><li><span className="is-violet" />Draft<b>{draft.length}</b></li><li><span className="is-rose" />Rejected<b>{rejected.length}</b></li></ul></div>
      </section>

      <div className="panel portal-panel">
        <div className="panel-head"><h2>Course oversight</h2><Link href="/admin/courses">View courses →</Link></div>
        <Notice error={error}/>
        {pending.map(c => <div className="problem-row" key={c.id}><div><h3>{c.title}</h3><small className="muted">{c.instructor?.full_name || 'Instructor'} · {c.category}{c.submitted_at ? ` · Submitted ${new Date(c.submitted_at).toLocaleDateString()}` : ' · Awaiting judge review'}</small></div><span className="tag">Awaiting judge</span></div>)}
        {!loading && !pending.length && !error && <p className="muted">No pending courses.</p>}
        {courses.filter(c => c.approved_by_tag).slice(0, 5).map(c => <div className="problem-row" key={`approved-${c.id}`}><div><h3>{c.title}</h3><small className="muted">Live course</small></div><span className="tag">{c.approved_by_tag}</span></div>)}
      </div>
    </div>
  </AdminPage>;
}
