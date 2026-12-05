import { useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, Card, ErrorBox, Field, Modal, Pager, ReasonModal, Table, fmtDT, useAction, useApi, usePaged, useToast } from '../ui';

export default function Admins() {
  const { can, me } = useAuth(); const w = can('admins.write'); const toast = useToast();
  const { f, set, setPage } = usePaged(); const { data, loading, error, reload } = useApi('/admins', f);
  const roles = useApi('/roles'); const [form, setForm] = useState<any>(null); const [del, setDel] = useState<any>(null); const [info, setInfo] = useState<any>(null);
  const status = async (a: any, action: string) => { try { await api.post(`/admins/${a.id}/status`, { action }); toast(`Admin ${action}d`); reload(); } catch (e: any) { toast(e.message, 'err'); } };
  return <div className="col">
    <div className="page-h"><div><h1>Admin management</h1><p>Administrators, roles and their activity</p></div>{w && <button className="btn primary" onClick={() => setForm('new')}>+ Create admin</button>}</div>
    <Card><div className="toolbar"><input className="search" placeholder="Search name or email…" onChange={(e) => set({ search: e.target.value || undefined })} />
      <select onChange={(e) => set({ status: e.target.value || undefined })}><option value="">All</option><option>active</option><option>suspended</option></select></div>
      {error ? <ErrorBox msg={error} retry={reload} /> : <Table loading={loading} rows={data?.items} cols={[{ key: 'name', label: 'Name', render: (a) => <b>{a.name}{a.id === me?.id && ' (you)'}</b> }, { key: 'email', label: 'Email' }, { key: 'role_label', label: 'Role', render: (a) => <Badge v={a.role_label} /> },
        { key: 'status', label: 'Status', render: (a) => <Badge v={a.status} /> }, { key: 'last_login_at', label: 'Last login', render: (a) => fmtDT(a.last_login_at) },
        { key: 'x', label: 'Actions', render: (a) => <div className="row gap"><button className="btn sm" onClick={() => setInfo(a)}>Activity</button>
          {w && a.id !== me?.id && <><button className="btn sm" onClick={() => setForm(a)}>Edit</button>
            {a.status === 'active' ? <button className="btn sm" onClick={() => status(a, 'suspend')}>Suspend</button> : <button className="btn sm" onClick={() => status(a, 'reactivate')}>Reactivate</button>}
            <button className="btn sm" onClick={() => setDel(a)}>Delete</button></>}</div> }]} />}<Pager data={data} onPage={setPage} /></Card>
    {form && <AdminForm a={form === 'new' ? null : form} roles={roles.data?.items ?? []} onClose={() => setForm(null)} onDone={() => { setForm(null); reload(); }} />}
    {del && <ReasonModal danger needReason={false} title={`Delete ${del.name}?`} intro="The admin loses access immediately. Their audit history is kept." submitLabel="Delete admin"
      onSubmit={async () => { try { await api.del(`/admins/${del.id}`); toast('Admin deleted'); reload(); return true; } catch (e: any) { toast(e.message, 'err'); return false; } }} onClose={() => setDel(null)} />}
    {info && <AdminInfo a={info} onClose={() => setInfo(null)} />}
  </div>;
}
function AdminForm({ a, roles, onClose, onDone }: any) {
  const [v, setV] = useState({ name: a?.name ?? '', email: a?.email ?? '', role: a?.role ?? 'support_agent', password: '' }); const { run, busy } = useAction();
  const save = () => run(() => (a ? api.patch(`/admins/${a.id}`, { name: v.name, role: v.role }) : api.post('/admins', v)), a ? 'Admin updated' : 'Admin created').then((ok) => ok && onDone());
  return <Modal title={a ? 'Edit admin' : 'Create admin'} onClose={onClose}>
    <Field label="Name"><input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} autoFocus /></Field>
    {!a && <Field label="Email"><input type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} /></Field>}
    <Field label="Role"><select value={v.role} onChange={(e) => setV({ ...v, role: e.target.value })}>{roles.map((r: any) => <option key={r.id} value={r.name}>{r.label}</option>)}</select></Field>
    {!a && <Field label="Temporary password" hint="Min 10 characters with letters and numbers. The admin must change it at first sign-in."><input type="password" autoComplete="new-password" value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} /></Field>}
    <div className="row end gap"><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || v.name.length < 2 || (!a && (!v.email || v.password.length < 10))} onClick={save}>{a ? 'Save' : 'Create admin'}</button></div></Modal>;
}
function AdminInfo({ a, onClose }: any) {
  const [tab, setTab] = useState<'logins' | 'activity'>('activity'); const { f, setPage } = usePaged({ pageSize: 10 }); const { data, loading } = useApi(`/admins/${a.id}/${tab}`, f);
  return <Modal title={`${a.name} · history`} onClose={onClose} wide><div className="tabs">{(['activity', 'logins'] as const).map((t) => <button key={t} className={t === tab ? 'on' : ''} onClick={() => { setTab(t); setPage(1); }}>{t === 'logins' ? 'Login history' : 'Activity logs'}</button>)}</div>
    {tab === 'logins' ? <Table loading={loading} rows={data?.items} cols={[{ key: 'created_at', label: 'When', render: (r) => fmtDT(r.created_at) }, { key: 'success', label: 'Result', render: (r) => <Badge v={r.success ? 'ok' : r.failure_reason ?? 'failed'} /> }, { key: 'ip', label: 'IP' }, { key: 'user_agent', label: 'Browser', render: (r) => r.user_agent?.slice(0, 50) }]} />
      : <Table loading={loading} rows={data?.items} cols={[{ key: 'created_at', label: 'When', render: (r) => fmtDT(r.created_at) }, { key: 'action', label: 'Action', render: (r) => <Badge v={r.action} /> }, { key: 't', label: 'Target', render: (r) => (r.target_type ? `${r.target_type} #${r.target_id}` : '—') }, { key: 'ip', label: 'IP' }]} />}
    <Pager data={data} onPage={setPage} /></Modal>;
}
