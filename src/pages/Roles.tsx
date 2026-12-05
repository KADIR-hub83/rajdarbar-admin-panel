import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, Card, ErrorBox, Field, Modal, Spinner, useAction, useApi, useToast } from '../ui';

export default function Roles() {
  const { can } = useAuth(); const w = can('roles.write'); const toast = useToast(); const { data, loading, error, reload } = useApi('/roles');
  const [sel, setSel] = useState<number | null>(null); const [perms, setPerms] = useState<string[]>([]); const [creating, setCreating] = useState(false); const { run, busy } = useAction();
  const role = data?.items.find((r: any) => r.id === sel) ?? null;
  useEffect(() => { if (data && !sel) setSel(data.items[0]?.id ?? null); }, [data]); // eslint-disable-line
  useEffect(() => { if (role) setPerms(role.permissions); }, [role?.id, data]); // eslint-disable-line
  if (loading && !data) return <Spinner />; if (error) return <ErrorBox msg={error} retry={reload} />;
  const locked = !w || role?.name === 'super_admin'; const groups = Object.entries<string[]>((data.permissionCatalog as string[]).reduce((m: any, p: string) => { (m[p.split('.')[0]] ??= []).push(p); return m; }, {}));
  const toggle = (p: string) => setPerms((x) => (x.includes(p) ? x.filter((y) => y !== p) : [...x, p]));
  return <div className="col">
    <div className="page-h"><div><h1>Roles & permissions</h1><p>Role-based access control for administrators</p></div>{w && <button className="btn primary" onClick={() => setCreating(true)}>+ New role</button>}</div>
    <div className="grid" style={{ gridTemplateColumns: 'minmax(220px,300px) 1fr' }}>
      <Card title="Roles"><div className="col" style={{ gap: 6 }}>{data.items.map((r: any) => <button key={r.id} className={`btn ${r.id === sel ? 'primary' : ''}`} style={{ textAlign: 'left' }} onClick={() => setSel(r.id)}><b>{r.label}</b><br /><small>{r.admins} admin(s){r.is_system ? ' · built-in' : ''}</small></button>)}</div></Card>
      {role && <Card title={<>{role.label} {role.is_system && <Badge v="built-in" />}</>} actions={<>{w && !role.is_system && <button className="btn sm" onClick={async () => { if (!confirm('Delete this role?')) return; try { await api.del(`/roles/${role.id}`); toast('Role deleted'); setSel(null); reload(); } catch (e: any) { toast(e.message, 'err'); } }}>Delete role</button>}
        {!locked && <button className="btn primary sm" disabled={busy} onClick={() => run(() => api.put(`/roles/${role.id}/permissions`, { permissions: perms }), 'Permissions saved').then(reload)}>Save permissions</button>}</>}>
        <p className="muted" style={{ marginTop: 0 }}>{role.description}{role.name === 'super_admin' && ' Super Admin always has every permission and cannot be edited.'}</p>
        {role.name === 'super_admin' ? <p><b>All permissions (*)</b></p> : groups.map(([g, ps]) => <div key={g} style={{ marginBottom: 12 }}><b style={{ textTransform: 'capitalize' }}>{g}</b>
          <div className="permgrid">{ps.map((p) => <label key={p} className="chk"><input type="checkbox" disabled={locked} checked={perms.includes(p)} onChange={() => toggle(p)} />{p}</label>)}</div></div>)}</Card>}
    </div>
    {creating && <NewRole catalog={data.permissionCatalog} onClose={() => setCreating(false)} onDone={() => { setCreating(false); reload(); }} />}
  </div>;
}
function NewRole({ catalog, onClose, onDone }: any) {
  const [v, setV] = useState({ name: '', label: '', description: '' }); const [p, setP] = useState<string[]>([]); const { run, busy } = useAction();
  return <Modal title="New role" onClose={onClose} wide><div className="fgrid"><Field label="Key" hint="lowercase letters, numbers, underscore"><input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') })} autoFocus /></Field>
    <Field label="Display name"><input value={v.label} onChange={(e) => setV({ ...v, label: e.target.value })} /></Field></div><Field label="Description"><input value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></Field>
    <div className="permgrid">{catalog.map((x: string) => <label key={x} className="chk"><input type="checkbox" checked={p.includes(x)} onChange={() => setP((a) => (a.includes(x) ? a.filter((y) => y !== x) : [...a, x]))} />{x}</label>)}</div>
    <div className="row end gap" style={{ marginTop: 14 }}><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || v.name.length < 2 || v.label.length < 2}
      onClick={() => run(() => api.post('/roles', { ...v, description: v.description || undefined, permissions: p }), 'Role created').then((ok) => ok && onDone())}>Create role</button></div></Modal>;
}
