import { useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, Card, DownloadMenu, ErrorBox, Field, Modal, Pager, Stat, Table, fmtDT, fmtN, useAction, useApi, useDebounced, usePaged } from '../ui';

const KINDS = ['signup_bonus', 'promo', 'coupon', 'admin_award', 'admin_deduct', 'game_stake', 'game_win', 'stake_refund'];

export default function Points() {
  const { can } = useAuth(); const { f, set, setPage } = usePaged(); const [q, setQ] = useState(''); const search = useDebounced(q);
  const sum = useApi('/points/summary', {}, { live: true });
  const led = useApi('/points/ledger', { ...f, search: search || undefined }, { live: true });
  const [adj, setAdj] = useState(false); const s = sum.data;
  return <div className="col">
    <div className="page-h"><div><h1>Virtual points management</h1><p>Virtual points are free, non-redeemable and have no cash value. The ledger is permanent and cannot be edited.</p></div>
      <div className="row gap">{can('reports.read') && <DownloadMenu label="Export report" onPick={(format) => api.download('/reports/points', { range: f.from ? 'custom' : '30d', from: f.from, to: f.to, status: f.kind, search: search || undefined, format })} />}
        {can('points.adjust') && <button className="btn primary" onClick={() => setAdj(true)}>Award / deduct</button>}</div></div>
    {sum.error && <ErrorBox msg={sum.error} retry={sum.reload} />}
    <div className="grid gstat"><Stat label="Total points issued" value={fmtN(s?.total_issued)} sub="Bonus, promo, coupons, admin" /><Stat label="Total points used" value={fmtN(s?.total_used)} sub="Stakes" />
      <Stat label="Awarded as winnings" value={fmtN(s?.total_awarded_wins)} /><Stat label="Admin awarded" value={fmtN(s?.admin_awarded)} /><Stat label="Admin deducted" value={fmtN(s?.admin_deducted)} />
      <Stat label="In circulation" value={fmtN(s?.points_in_circulation)} sub={`${fmtN(s?.ledger_entries)} ledger entries`} /></div>
    <Card title="Complete points ledger">
      <div className="toolbar"><input className="search" placeholder="Search username or reason…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <select value={f.kind ?? ''} onChange={(e) => set({ kind: e.target.value || undefined })}><option value="">All types</option>{KINDS.map((k) => <option key={k} value={k}>{k.replace('_', ' ')}</option>)}</select>
        <input type="number" placeholder="User ID" style={{ width: 110 }} onChange={(e) => set({ userId: e.target.value || undefined })} />
        <input type="date" aria-label="From" onChange={(e) => set({ from: e.target.value || undefined })} /><input type="date" aria-label="To" onChange={(e) => set({ to: e.target.value || undefined })} /></div>
      {led.error ? <ErrorBox msg={led.error} retry={led.reload} /> : <Table loading={led.loading} rows={led.data?.items} cols={[
        { key: 'id', label: 'Entry' }, { key: 'created_at', label: 'Date', render: (r) => fmtDT(r.created_at) }, { key: 'u', label: 'User', render: (r) => `#${r.user_id} ${r.username}` }, { key: 'kind', label: 'Type', render: (r) => <Badge v={r.kind.replace('_', ' ')} /> },
        { key: 'amount', label: 'Amount', align: 'right', render: (r) => <b style={{ color: r.amount > 0 ? 'var(--good)' : 'var(--bad)' }}>{r.amount > 0 ? '+' : ''}{fmtN(r.amount)}</b> }, { key: 'balance_after', label: 'Balance after', align: 'right', render: (r) => fmtN(r.balance_after) },
        { key: 'reason', label: 'Reason' }, { key: 'admin_name', label: 'Admin' }]} />}
      <Pager data={led.data} onPage={setPage} /></Card>
    {adj && <Adjust onClose={() => setAdj(false)} onDone={() => { setAdj(false); sum.reload(); led.reload(); }} />}
  </div>;
}
function Adjust({ onClose, onDone }: any) {
  const [v, setV] = useState({ userId: '', type: 'award', amount: '', reason: '' }); const { run, busy } = useAction();
  const ok = Number(v.userId) > 0 && Number(v.amount) >= 1 && v.reason.trim().length >= 3;
  return <Modal title="Award or deduct points" onClose={onClose}>
    <Field label="User ID"><input type="number" value={v.userId} onChange={(e) => setV({ ...v, userId: e.target.value })} autoFocus /></Field>
    <Field label="Action"><select value={v.type} onChange={(e) => setV({ ...v, type: e.target.value })}><option value="award">Award points</option><option value="deduct">Deduct points</option></select></Field>
    <Field label="Amount"><input type="number" min={1} value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} /></Field>
    <Field label="Reason (required, permanent)"><textarea rows={2} value={v.reason} onChange={(e) => setV({ ...v, reason: e.target.value })} /></Field>
    <div className="row end gap"><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!ok || busy}
      onClick={() => run(() => api.post('/points/adjust', { userId: Number(v.userId), type: v.type, amount: Number(v.amount), reason: v.reason.trim() }), 'Ledger updated').then((o) => o && onDone())}>Confirm</button></div></Modal>;
}
