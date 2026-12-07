'use client';
import Link from 'next/link';
import {useEffect, useState} from 'react';
import PortalShell from '../../components/PortalShell';
import VenusLoading from '../../components/VenusLoading';
import {api} from '../../lib/api';

export default function JudgeOverview() {
  const [stats, setStats] = useState<any>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api('/dashboard/').then(setStats).catch(err => setError(err instanceof Error ? err.message : 'Could not load judge overview.'));
  }, []);
  return <PortalShell title="Judge overview" role="Judge" eyebrow="Review and judging">
    {error && <div className="form-error" role="alert">{error}</div>}
    {!stats && !error ? <VenusLoading label="Loading judge overview…"/> : <>
      <div className="statgrid">
        <div className="stat"><span>Pending courses</span><b>{stats?.pending_courses ?? 0}</b><small>Awaiting your decision</small></div>
        <div className="stat"><span>Courses reviewed</span><b>{stats?.courses_reviewed ?? 0}</b><small>Your recorded decisions</small></div>
        <div className="stat"><span>Hackathons to judge</span><b>{stats?.hackathons_awaiting_judging ?? 0}</b><small>Ended, result not sent</small></div>
        <div className="stat"><span>Results sent to admin</span><b>{stats?.hackathon_results_submitted ?? 0}</b><small>Admin publishes final results</small></div>
      </div>
      <div className="dashboard-columns">
        <section className="panel"><div className="panel-head"><h2>Course reviews</h2><Link href="/judge/courses">Open queue →</Link></div><p className="muted">Approve a course to publish it directly, reject it, or request changes with feedback for the instructor.</p></section>
        <section className="panel"><div className="panel-head"><h2>Hackathon judging</h2><Link href="/judge/hackathons">Judge submissions →</Link></div><p className="muted">Score and rank participants, then send the judged result to Admin. Admin publishes the final result.</p></section>
      </div>
    </>}
  </PortalShell>;
}
