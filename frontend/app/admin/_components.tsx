'use client';
import VenusLoading from '../../components/VenusLoading';
import { FormEvent, useEffect, useState, ReactNode } from 'react';
import PortalShell from '../../components/PortalShell';
import { api, list, patch, post } from '../../lib/api';

export const remove = (path: string) => api(path, { method: 'DELETE' });

export function AdminPage({ title, children, eyebrow }: { title: string; children: ReactNode; eyebrow?: string }) {
  return <PortalShell title={title} role="Admin" eyebrow={eyebrow || 'Operations'}>{children}</PortalShell>;
}
export function Notice({ error }: { error?: string }) { return error ? <div className="form-error" role="alert">{error}</div> : null; }
export function useCollection<T = any>(path: string) {
  const [data, setData] = useState<T[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const reload = () => { setLoading(true); setError(''); api(path).then(x => setData(list(x) as T[])).catch(e => setError(e instanceof Error ? e.message : 'Could not load this list.')).finally(() => setLoading(false)); };
  useEffect(reload, [path]); return { data, loading, error, reload };
}
export function Action({ label, onClick, tone = 'soft' }: { label: string; onClick: () => Promise<void> | void; tone?: string }) {
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  return <span><button className={'btn btn-' + tone} disabled={busy} onClick={async () => { setBusy(true); setError(''); try { await onClick(); } catch (e) { setError(e instanceof Error ? e.message : 'Action failed.'); } finally { setBusy(false); } }}>{busy ? 'Working…' : label}</button>{error && <small className="form-error" role="alert">{error}</small>}</span>;
}
export function Users() {
  const { data, loading, error, reload } = useCollection<any>('/staff/users/');
  const [judge, setJudge] = useState({full_name: '', email: '', password: '', title: '', expertise: ''});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const change = async (id: number, body: any) => { await patch(`/staff/users/${id}/`, body); reload(); };
  async function createJudge(event: FormEvent) {
    event.preventDefault(); setBusy(true); setFormError('');
    try {
      await post('/staff/users/', judge);
      setJudge({full_name: '', email: '', password: '', title: '', expertise: ''});
      reload();
    } catch (err) { setFormError(err instanceof Error ? err.message : 'Could not create judge account.'); }
    finally { setBusy(false); }
  }
  return <AdminPage title="Users & judges">
    <form className="panel" onSubmit={createJudge}>
      <div className="panel-head"><div><h2>Create judge account</h2><p className="muted">Judges are admin-created; public registration cannot create a judge.</p></div></div>
      <Notice error={formError}/>
      <div className="field"><label htmlFor="judge-name">Full name</label><input id="judge-name" required maxLength={150} value={judge.full_name} onChange={event => setJudge({...judge, full_name: event.target.value})}/></div>
      <div className="field"><label htmlFor="judge-email">Email</label><input id="judge-email" type="email" required maxLength={254} value={judge.email} onChange={event => setJudge({...judge, email: event.target.value})}/></div>
      <div className="field"><label htmlFor="judge-password">Temporary password</label><input id="judge-password" type="password" required minLength={10} maxLength={128} value={judge.password} onChange={event => setJudge({...judge, password: event.target.value})}/></div>
      <div className="field"><label htmlFor="judge-title">Title (optional)</label><input id="judge-title" maxLength={150} value={judge.title} onChange={event => setJudge({...judge, title: event.target.value})}/></div>
      <div className="field"><label htmlFor="judge-expertise">Expertise (optional)</label><input id="judge-expertise" maxLength={255} value={judge.expertise} onChange={event => setJudge({...judge, expertise: event.target.value})}/></div>
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Creating…' : 'Create judge'}</button>
    </form>
    <div className="panel"><div className="panel-head"><div><h2>Account review</h2><p className="muted">Control active access.</p></div></div><Notice error={error}/>{loading ? <VenusLoading label="Loading accounts…"/> : <div className="table-wrap"><table className="table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Active</th><th>Actions</th></tr></thead><tbody>{data.map(u => <tr key={u.id}><td>{u.full_name}</td><td>{u.email}</td><td>{u.role}</td><td>{String(u.is_active)}</td><td><Action label={u.is_active ? 'Block' : 'Unblock'} onClick={() => change(u.id, { is_active: !u.is_active })} /></td></tr>)}</tbody></table></div>}</div>
  </AdminPage>;
}
export { api, list, patch, post };
