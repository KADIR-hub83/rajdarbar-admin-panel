import { useState } from 'react';
import { api } from '../api';
import { Badge, Card, Col, DownloadMenu, ErrorBox, Modal, Pager, Segmented, Table, fmtDT, fmtN, useApi, usePaged } from '../ui';

export default function Predictions() {
  const { f, set, setPage } = usePaged(); const [sel, setSel] = useState<any>(null);
  const { data, loading, error, reload } = useApi('/predictions', f, { live: true });
  const games = useApi('/games', { pageSize: 100 });
  const cols: Col[] = [
    { key: 'prediction_code', label: 'Prediction ID' }, { key: 'user_id', label: 'User ID', render: (p) => `${p.user_id} · ${p.username}` }, { key: 'game_id', label: 'Game', render: (p) => `#${p.game_id} ${p.game_name}` },
    { key: 'created_at', label: 'Date', render: (p) => fmtDT(p.created_at) }, { key: 'type', label: 'Type', render: (p) => `${p.type}: ${p.choice}` }, { key: 'points_staked', label: 'Points used', align: 'right' },
    { key: 'outcome', label: 'Result', render: (p) => (p.result_number !== null && p.result_number !== undefined ? `${p.outcome} (number ${p.result_number})` : p.outcome ?? '—') },
    { key: 'status', label: 'Status', render: (p) => <Badge v={p.status} /> },
  ];
  return <div className="col">
    <div className="page-h"><div><h1>Prediction management</h1><p>All results are derived from published commit-reveal seeds</p></div>
      <DownloadMenu onPick={(format) => api.download('/reports/predictions', { range: f.from ? 'custom' : '30d', from: f.from, to: f.to, status: f.status, format })} /></div>
    <Card>
      <div className="toolbar"><Segmented value={f.status ?? ''} onChange={(v) => set({ status: v || undefined })} options={[{ v: '', l: 'All' }, { v: 'pending', l: 'Pending' }, { v: 'completed', l: 'Completed' }, { v: 'cancelled', l: 'Cancelled' }]} />
        <select value={f.gameId ?? ''} onChange={(e) => set({ gameId: e.target.value || undefined })}><option value="">All games</option>{games.data?.items.map((g: any) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
        <input type="number" placeholder="User ID" style={{ width: 110 }} onChange={(e) => set({ userId: e.target.value || undefined })} />
        <input type="date" aria-label="From" value={f.from ?? ''} onChange={(e) => set({ from: e.target.value || undefined })} /><input type="date" aria-label="To" value={f.to ?? ''} onChange={(e) => set({ to: e.target.value || undefined })} /></div>
      {error ? <ErrorBox msg={error} retry={reload} /> : <Table cols={cols} rows={data?.items} loading={loading} onRow={async (p) => setSel(await api.get(`/predictions/${p.id}`))} empty="No predictions match your filters" />}
      <Pager data={data} onPage={setPage} /></Card>
    {sel && <Modal title={`Prediction ${sel.prediction_code}`} onClose={() => setSel(null)}><dl className="kv">
      <dt>User</dt><dd>#{sel.user_id} {sel.username}</dd><dt>Game</dt><dd>{sel.game_name} · round {sel.round_id}</dd><dt>Prediction</dt><dd>{sel.type}: {sel.choice}</dd><dt>Points used</dt><dd>{fmtN(sel.points_staked)}</dd>
      <dt>Status</dt><dd><Badge v={sel.status} /></dd><dt>Result</dt><dd>{sel.outcome ? `${sel.outcome} · number ${sel.result_number ?? '—'} · earned ${fmtN(sel.points_awarded)}` : 'Not settled yet'}</dd>
      <dt>Resulted at</dt><dd>{fmtDT(sel.resulted_at)}</dd><dt>Commitment</dt><dd><code style={{ wordBreak: 'break-all' }}>{sel.commitment}</code></dd><dt>Revealed seed</dt><dd><code style={{ wordBreak: 'break-all' }}>{sel.seed ?? 'hidden until settlement'}</code></dd></dl></Modal>}
  </div>;
}
