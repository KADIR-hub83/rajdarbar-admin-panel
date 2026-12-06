import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, Card, Col, ErrorBox, Pager, ReasonModal, Segmented, Stat, Table, clearApiCache, fmtDT, fmtN, useApi, usePaged, useToast } from '../ui';

const istToday = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const sess = (s: string | null) => (s === 'open' ? 'Open' : s === 'close' ? 'Close' : '—');
const num = (n: string) => (n === 'odd' ? 'Odd' : n === 'even' ? 'Even' : n);
const won = (n?: number) => (n ? <b style={{ color: 'var(--good)' }}>+{fmtN(n)}</b> : <span className="muted">—</span>);
const lost = (n?: number) => (n ? <b style={{ color: 'var(--bad)' }}>−{fmtN(n)}</b> : <span className="muted">—</span>);

/** Every bid placed from the app: which market, which game, which number, points used, and what the user won or lost. */
export default function Bids() {
  const { can } = useAuth(); const toast = useToast(); const canDelete = can('predictions.manage');
  const { f, set, setPage } = usePaged({ pageSize: 25 });
  const [tab, setTab] = useState<'numbers' | 'bids'>('numbers');
  const [del, setDel] = useState<any>(null);
  useEffect(() => { const d = istToday(); set({ from: d, to: d }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const ready = !!f.from;
  const markets = useApi('/markets', {});
  const { page: _p, pageSize: _ps, ...flt } = f; // totals do not depend on the page
  const summary = useApi(ready ? '/bids/summary' : null, flt, { live: true });
  const list = useApi(ready ? '/bids' : null, f, { live: true });

  /** Drops every cached response, then re-reads both lists from the server. */
  const refreshAll = () => { clearApiCache(); summary.reload(); list.reload(); };

  const numberCols: Col[] = [
    { key: 'market_name', label: 'Market' },
    { key: 'game_label', label: 'Game' },
    { key: 'session', label: 'Session', render: (r) => sess(r.session) },
    { key: 'number', label: 'Number', render: (r) => <b style={{ fontSize: 16, letterSpacing: 1 }}>{num(r.number)}</b> },
    { key: 'bids', label: 'Bids', align: 'right', render: (r) => fmtN(r.bids) },
    { key: 'points', label: 'Total points', align: 'right', render: (r) => <b>{fmtN(r.points)}</b> },
    { key: 'won_points', label: 'Won', align: 'right', render: (r) => won(r.won_points) },
    { key: 'lost_points', label: 'Lost', align: 'right', render: (r) => lost(r.lost_points) },
  ];
  const bidCols: Col[] = [
    { key: 'created_at', label: 'Time', render: (r) => fmtDT(r.created_at) },
    { key: 'batch_code', label: 'Batch' },
    { key: 'username', label: 'User', render: (r) => `#${r.user_id} · ${r.username ?? '—'}` },
    { key: 'market_name', label: 'Market' },
    { key: 'game_label', label: 'Game' },
    { key: 'session', label: 'Session', render: (r) => sess(r.session) },
    { key: 'number', label: 'Number', render: (r) => <b style={{ fontSize: 16, letterSpacing: 1 }}>{num(r.number)}</b> },
    { key: 'points', label: 'Points used', align: 'right', render: (r) => fmtN(r.points) },
    { key: 'rate', label: 'Rate', align: 'right', render: (r) => (r.rate ? `${r.rate.stake} → ${r.rate.reward}` : '—') },
    { key: 'result', label: 'Result', render: (r) => r.result ?? '—' },
    { key: 'won_points', label: 'User won', align: 'right', render: (r) => won(r.won_points) },
    { key: 'lost_points', label: 'User lost', align: 'right', render: (r) => lost(r.lost_points) },
    { key: 'status', label: 'Status', render: (r) => <Badge v={r.status} /> },
    ...(canDelete ? [{ key: 'actions', label: '', render: (r: any) => <button className="btn sm danger" onClick={() => setDel(r)}>Delete</button> }] : []),
  ];

  const t = summary.data?.totals;

  return <div className="col">
    <div className="page-h">
      <div><h1>Market Bids</h1><p>Which market, which game and which number was predicted, with the points used, won and lost</p></div>
      <button className="btn" onClick={refreshAll}>↻ Refresh</button>
    </div>

    <div className="grid gstat">
      <Stat label="Bids" value={fmtN(t?.bids ?? 0)} sub={`${fmtN(t?.won_bids ?? 0)} won · ${fmtN(t?.lost_bids ?? 0)} lost`} />
      <Stat label="Points used" value={fmtN(t?.points ?? 0)} sub={`${fmtN(t?.pending_points ?? 0)} still pending`} />
      <Stat label="Users" value={fmtN(t?.users ?? 0)} />
      <Stat label="User won points" value={<span style={{ color: 'var(--good)' }}>+{fmtN(t?.won_points ?? 0)}</span>} sub="paid into user wallets" />
      <Stat label="User lost points" value={<span style={{ color: 'var(--bad)' }}>−{fmtN(t?.lost_points ?? 0)}</span>} sub="stakes of lost bids" />
    </div>

    <Card>
      <div className="toolbar">
        <select value={f.marketId ?? ''} onChange={(e) => set({ marketId: e.target.value || undefined })}>
          <option value="">All markets</option>
          {markets.data?.items?.map((m: any) => <option key={m.id} value={m.id}>{m.displayName || m.name}</option>)}
        </select>
        <select value={f.status ?? ''} onChange={(e) => set({ status: e.target.value || undefined })}>
          <option value="">All status</option><option value="pending">Pending</option><option value="won">Won</option><option value="lost">Lost</option>
        </select>
        <Segmented value={f.session ?? ''} onChange={(v) => set({ session: v || undefined })} options={[{ v: '', l: 'Both' }, { v: 'open', l: 'Open' }, { v: 'close', l: 'Close' }]} />
        <input placeholder="Number (e.g. 5, 47, 128)" style={{ width: 170 }} onChange={(e) => set({ number: e.target.value.trim() || undefined })} />
        <input type="number" placeholder="User ID" style={{ width: 100 }} onChange={(e) => set({ userId: e.target.value || undefined })} />
        <input type="date" aria-label="From" value={f.from ?? ''} onChange={(e) => set({ from: e.target.value || undefined })} />
        <input type="date" aria-label="To" value={f.to ?? ''} onChange={(e) => set({ to: e.target.value || undefined })} />
      </div>
      <Segmented value={tab} onChange={(v) => setTab(v as any)} options={[{ v: 'numbers', l: 'Number-wise totals' }, { v: 'bids', l: 'All bids' }]} />
    </Card>

    {tab === 'numbers' ? <>
      <Card title="Market-wise totals">
        <Table cols={[
          { key: 'market_name', label: 'Market' },
          { key: 'bids', label: 'Bids', align: 'right', render: (r) => fmtN(r.bids) },
          { key: 'points', label: 'Points used', align: 'right', render: (r) => <b>{fmtN(r.points)}</b> },
          { key: 'won_points', label: 'User won', align: 'right', render: (r) => won(r.won_points) },
          { key: 'lost_points', label: 'User lost', align: 'right', render: (r) => lost(r.lost_points) },
        ]} rows={summary.data?.markets} loading={summary.loading} empty="No bids in this range" />
      </Card>
      <Card title="Number-wise totals (highest points first within each market)">
        {summary.error ? <ErrorBox msg={summary.error} retry={summary.reload} />
          : <Table cols={numberCols} rows={summary.data?.numbers} loading={summary.loading} empty="No bids match your filters" />}
      </Card>
    </> : <Card>
      {list.error ? <ErrorBox msg={list.error} retry={list.reload} />
        : <Table cols={bidCols} rows={list.data?.items} loading={list.loading} empty="No bids match your filters" />}
      <Pager data={list.data} onPage={setPage} />
    </Card>}

    {del && <ReasonModal danger title={`Delete bid #${del.id}?`}
      intro={del.status === 'pending'
        ? `This bid is still pending. It will be removed and its ${fmtN(del.points)} points will be refunded to ${del.username ?? 'the user'}'s wallet.`
        : `This only removes the history row. The wallet and ledger are NOT changed, so ${del.username ?? 'the user'}'s balance stays exactly as it is.`}
      submitLabel="Delete bid"
      onSubmit={async (reason) => {
        try {
          const r = await api.del(`/bids/${del.id}`, { reason });
          toast(r.refunded ? `Bid deleted · ${fmtN(r.refunded)} points refunded` : 'Bid deleted');
          refreshAll();
          return true;
        } catch (e: any) { toast(e.message, 'err'); return false; }
      }}
      onClose={() => setDel(null)} />}
  </div>;
}