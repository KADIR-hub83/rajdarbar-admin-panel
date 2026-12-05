import { useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, Card, ErrorBox, Modal, Pager, Segmented, Spinner, Table, fmtDT, useAction, useApi, usePaged } from '../ui';

export default function Tickets() {
  const { f, set, setPage } = usePaged(); const { data, loading, error, reload } = useApi('/tickets', f, { live: true }); const [sel, setSel] = useState<number | null>(null);
  return <div className="col">
    <div className="page-h"><div><h1>Support tickets</h1><p>Questions and issues raised by players</p></div></div>
    <Card><div className="toolbar"><Segmented value={f.status ?? ''} onChange={(v) => set({ status: v || undefined })} options={[{ v: '', l: 'All' }, { v: 'open', l: 'Open' }, { v: 'pending', l: 'Pending' }, { v: 'resolved', l: 'Resolved' }, { v: 'closed', l: 'Closed' }]} />
      <select value={f.priority ?? ''} onChange={(e) => set({ priority: e.target.value || undefined })}><option value="">Any priority</option>{['low', 'normal', 'high', 'urgent'].map((p) => <option key={p}>{p}</option>)}</select>
      <input className="search" placeholder="Search subject or username…" onChange={(e) => set({ search: e.target.value || undefined })} /></div>
      {error ? <ErrorBox msg={error} retry={reload} /> : <Table loading={loading} rows={data?.items} onRow={(t) => setSel(t.id)} empty="No tickets" cols={[{ key: 'id', label: 'Ticket' }, { key: 'subject', label: 'Subject' }, { key: 'username', label: 'User', render: (t) => `#${t.user_id} ${t.username}` },
        { key: 'status', label: 'Status', render: (t) => <Badge v={t.status} /> }, { key: 'priority', label: 'Priority', render: (t) => <Badge v={t.priority} /> }, { key: 'assigned_to', label: 'Assigned' }, { key: 'updated_at', label: 'Updated', render: (t) => fmtDT(t.updated_at) }]} />}
      <Pager data={data} onPage={setPage} /></Card>
    {sel && <Ticket id={sel} onClose={() => { setSel(null); reload(); }} />}
  </div>;
}
function Ticket({ id, onClose }: { id: number; onClose: () => void }) {
  const { can } = useAuth(); const { data, reload } = useApi(`/tickets/${id}`, {}, { live: true }); const [msg, setMsg] = useState(''); const { run, busy } = useAction();
  const upd = (b: any) => run(() => api.patch(`/tickets/${id}`, b), 'Ticket updated').then(reload);
  return <Modal title={data ? `#${data.id} · ${data.subject}` : 'Ticket'} onClose={onClose} wide>{!data ? <Spinner /> : <>
    <div className="row gap wrap" style={{ marginBottom: 12 }}><span>From <b>{data.username}</b></span><Badge v={data.status} /><Badge v={data.priority} />
      {can('tickets.write') && <><select style={{ width: 'auto' }} value={data.status} onChange={(e) => upd({ status: e.target.value })}>{['open', 'pending', 'resolved', 'closed'].map((s) => <option key={s}>{s}</option>)}</select>
        <select style={{ width: 'auto' }} value={data.priority} onChange={(e) => upd({ priority: e.target.value })}>{['low', 'normal', 'high', 'urgent'].map((s) => <option key={s}>{s}</option>)}</select></>}</div>
    <div style={{ maxHeight: 340, overflowY: 'auto', marginBottom: 12 }}>{data.messages.map((m: any) => <div key={m.id} className={`msg ${m.author_type}`}>{m.body}<small>{m.author_type === 'admin' ? m.admin_name : data.username} · {fmtDT(m.created_at)}</small></div>)}</div>
    {can('tickets.write') && <div className="row gap"><input placeholder="Write a reply…" value={msg} onChange={(e) => setMsg(e.target.value)} /><button className="btn primary" disabled={busy || !msg.trim()} onClick={() => run(() => api.post(`/tickets/${id}/messages`, { message: msg.trim() }), 'Reply sent').then((ok) => { if (ok) { setMsg(''); reload(); } })}>Send</button></div>}</>}</Modal>;
}
