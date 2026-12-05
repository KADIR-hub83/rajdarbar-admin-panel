import { useState } from 'react';
import { Badge, Card, ErrorBox, Modal, Pager, Table, fmtDT, useApi, usePaged } from '../ui';

export default function Logs() {
  const { f, set, setPage } = usePaged(); const { data, loading, error, reload } = useApi('/logs', f, { live: true }); const [sel, setSel] = useState<any>(null);
  return <div className="col">
    <div className="page-h"><div><h1>Activity logs</h1><p>Permanent audit trail of every administrator action</p></div></div>
    <Card><div className="toolbar"><input className="search" placeholder="Filter by action (e.g. points, user.suspend)…" onChange={(e) => set({ action: e.target.value || undefined })} />
      <select onChange={(e) => set({ targetType: e.target.value || undefined })}><option value="">All targets</option>{['user', 'game', 'round', 'coupon', 'admin', 'role', 'settings', 'report', 'notification', 'ticket', 'category'].map((t) => <option key={t}>{t}</option>)}</select>
      <input type="date" aria-label="From" onChange={(e) => set({ from: e.target.value || undefined })} /><input type="date" aria-label="To" onChange={(e) => set({ to: e.target.value || undefined })} /></div>
      {error ? <ErrorBox msg={error} retry={reload} /> : <Table loading={loading} rows={data?.items} onRow={setSel} cols={[{ key: 'created_at', label: 'When', render: (l) => fmtDT(l.created_at) }, { key: 'admin_name', label: 'Admin', render: (l) => l.admin_name ?? 'system' },
        { key: 'action', label: 'Action', render: (l) => <Badge v={l.action} /> }, { key: 'target', label: 'Target', render: (l) => (l.target_type ? `${l.target_type} #${l.target_id}` : '—') }, { key: 'ip', label: 'IP' }]} />}
      <Pager data={data} onPage={setPage} /></Card>
    {sel && <Modal title={sel.action} onClose={() => setSel(null)}><dl className="kv"><dt>Admin</dt><dd>{sel.admin_name ?? 'system'}</dd><dt>When</dt><dd>{fmtDT(sel.created_at)}</dd><dt>IP</dt><dd>{sel.ip}</dd></dl><pre className="json">{JSON.stringify(sel.details, null, 2)}</pre></Modal>}
  </div>;
}
