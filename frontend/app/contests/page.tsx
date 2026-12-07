'use client';

import Link from 'next/link';
import {useCallback, useEffect, useState} from 'react';
import PortalShell from '../../components/PortalShell';
import {api, list} from '../../lib/api';
import {LearnerError, LearnerEmpty, LearnerLoading} from '../../components/LearnerStates';

type Contest = {
  id: number;
  event_type?: 'contest' | 'hackathon';
  title: string;
  description: string;
  poster_url?: string;
  participation_details?: string;
  starts_at: string;
  ends_at: string;
  prize?: string;
  status?: string;
};

export default function Contests() {
  const [items, setItems] = useState<Contest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(list(await api('/contests/')));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load contests and hackathons.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  return <PortalShell title="Contest & Hackathon" eyebrow="Put your skills to work">
    <div className="panel">
      <div className="panel-head"><h2>Available contests & hackathons</h2><Link href="/leaderboard">Leaderboard →</Link></div>
      {loading ? <LearnerLoading label="Loading contests and hackathons…"/> : error ? <LearnerError message={error} retry={load}/> : items.length ? <div className="contest-card-grid">
        {items.map(contest => {
          const isHackathon = contest.event_type === 'hackathon';
          return <article className="contest-card" key={contest.id}>
            {contest.poster_url
              ? <img className="contest-card-poster" src={contest.poster_url} alt={`${contest.title} poster`}/>
              : <div className="contest-card-poster contest-card-poster-empty" aria-hidden="true">Venus Learning {isHackathon ? 'hackathon' : 'contest'}</div>}
            <div className="contest-card-body">
              {contest.status && <span className="tag">{contest.status}</span>}
              <h3>{contest.title}</h3>
              <small className="muted">{new Date(contest.starts_at).toLocaleString()} – {new Date(contest.ends_at).toLocaleString()}</small>
              {contest.prize && <p><strong>Prize pool:</strong> {contest.prize}</p>}
              {contest.description && <p className="muted">{contest.description}</p>}
              <div className="contest-card-actions">
                <Link className="btn btn-primary" href={`/contests/${contest.id}`}>See details</Link>
                <span className={`event-type-label ${isHackathon ? 'event-type-hackathon' : 'event-type-contest'}`}>{isHackathon ? 'Hackathon' : 'Contest'}</span>
              </div>
            </div>
          </article>;
        })}
      </div> : <LearnerEmpty>No contests or hackathons are scheduled yet.</LearnerEmpty>}
    </div>
  </PortalShell>;
}
