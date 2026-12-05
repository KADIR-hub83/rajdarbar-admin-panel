import { useState } from 'react';
import { api } from '../api';
import { Badge, Card, ErrorBox, Field, Modal, Pager, Table, fmtDT, useAction, useApi, usePaged, useToast } from '../ui';

export default function Notifications() {
  const { f, setPage } = usePaged(); const { data, loading, error, reload } = useApi('/notifications', f, { live: true }); const [open, setOpen] = useState(false); const toast = useToast();
  return <div className="col">
    <div className="page-h"><div><h1>Notifications</h1><p>Broadcast announcements to every user, or message one user</p></div><button className="btn primary" onClick={() => setOpen(true)}>+ New notification</button></div>
    <Card>{error ? <ErrorBox msg={error} retry={reload} /> : <Table loading={loading} rows={data?.items} empty="Nothing sent yet" cols={[
      { key: 'created_at', label: 'Sent', render: (n) => fmtDT(n.created_at) }, { key: 'type', label: 'Type', render: (n) => <Badge v={n.type} /> }, { key: 'to', label: 'Audience', render: (n) => (n.user_id ? `#${n.user_id} ${n.username ?? ''}` : 'All users') },
      { key: 'title', label: 'Title', render: (n) => <div><b>{n.title}</b><div className="muted" style={{ whiteSpace: 'normal', maxWidth: 420 }}>{n.body}</div></div> },
      { key: 'read_count', label: 'Read by', align: 'right' }, { key: 'expires_at', label: 'Expires', render: (n) => (n.expires_at ? fmtDT(n.expires_at) : '—') }, { key: 'created_by', label: 'By' },
      { key: 'a', label: '', render: (n) => <button className="btn sm" onClick={async () => { if (!confirm('Remove this notification?')) return; try { await api.del(`/notifications/${n.id}`); toast('Removed'); reload(); } catch (e: any) { toast(e.message, 'err'); } }}>Remove</button> }]} />}
      <Pager data={data} onPage={setPage} /></Card>
    {open && <Compose onClose={() => setOpen(false)} onDone={() => { setOpen(false); reload(); }} />}
  </div>;
}
function Compose({ onClose, onDone }: any) {
  const [v, setV] = useState({ title: '', body: '', type: 'announcement', userId: '', expiresAt: '' }); const { run, busy } = useAction();
  return <Modal title="New notification" onClose={onClose}>
    <Field label="Title"><input value={v.title} maxLength={120} onChange={(e) => setV({ ...v, title: e.target.value })} autoFocus /></Field>
    <Field label="Message"><textarea rows={4} maxLength={1000} value={v.body} onChange={(e) => setV({ ...v, body: e.target.value })} /></Field>
    <div className="fgrid"><Field label="Type"><select value={v.type} onChange={(e) => setV({ ...v, type: e.target.value })}><option value="announcement">Announcement</option><option value="system">System</option></select></Field>
      <Field label="User ID" hint="Empty = send to everyone"><input type="number" value={v.userId} onChange={(e) => setV({ ...v, userId: e.target.value })} /></Field></div>
    <Field label="Expires (optional)"><input type="datetime-local" value={v.expiresAt} onChange={(e) => setV({ ...v, expiresAt: e.target.value })} /></Field>
    <div className="row end gap"><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || v.title.length < 2 || v.body.length < 2}
      onClick={() => run(() => api.post('/notifications', { title: v.title, body: v.body, type: v.type, userId: v.userId ? Number(v.userId) : null, expiresAt: v.expiresAt ? new Date(v.expiresAt).toISOString() : null }), 'Notification sent').then((o) => o && onDone())}>Send</button></div></Modal>;
}
