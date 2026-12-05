import { useState } from 'react';
import { api } from '../api';
import { Card, ErrorBox, Field, Pager, Table, fmtDT, fmtN, todayStr, useAction, useApi, useDebounced } from '../ui';

const TYPES = [['registrations', 'User Registration Report'], ['active-users', 'Active Users Report'], ['game-activity', 'Game Activity Report'], ['predictions', 'Prediction Report'], ['points', 'Virtual Points Report'], ['coupons', 'Coupon Report'], ['admin-activity', 'Admin Activity Report']] as const;
const STATUS_HINT: Record<string, string> = { registrations: 'user status', 'game-activity': 'game status', predictions: 'prediction status', points: 'entry type (e.g. coupon)' };

export default function Reports() {
  const [type, setType] = useState<string>('registrations'); const [from, setFrom] = useState(todayStr(-29)); const [to, setTo] = useState(todayStr());
  const [q, setQ] = useState(''); const [status, setStatus] = useState(''); const [page, setPage] = useState(1); const search = useDebounced(q);
  const params = { range: 'custom', from, to, search: search || undefined, status: status || undefined, page, pageSize: 25 };
  const { data, loading, error, reload } = useApi(`/reports/${type}`, params); const { run, busy } = useAction();
  const dl = (format: string) => run(() => api.download(`/reports/${type}`, { ...params, format, page: undefined, pageSize: undefined }));
  const reset = (fn: () => void) => { fn(); setPage(1); };
  return <div className="col">
    <div className="page-h no-print"><div><h1>Reports & analytics</h1><p>Generated from live database records</p></div>
      <div className="row gap wrap"><button className="btn" disabled={busy} onClick={() => dl('csv')}>CSV</button><button className="btn" disabled={busy} onClick={() => dl('xlsx')}>Excel</button>
        <button className="btn primary" disabled={busy} onClick={() => run(() => api.openPdf(`/reports/${type}`, { ...params, format: 'pdf', page: undefined, pageSize: undefined }))}>PDF</button>
        <button className="btn" onClick={() => window.print()}>Print</button></div></div>
    <Card className="no-print"><div className="fgrid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))' }}>
      <Field label="Report"><select value={type} onChange={(e) => reset(() => { setType(e.target.value); setStatus(''); })}>{TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
      <Field label="From"><input type="date" value={from} max={to} onChange={(e) => reset(() => setFrom(e.target.value))} /></Field><Field label="To"><input type="date" value={to} min={from} max={todayStr()} onChange={(e) => reset(() => setTo(e.target.value))} /></Field>
      <Field label="Search"><input value={q} onChange={(e) => reset(() => setQ(e.target.value))} placeholder="Name, code, reason…" /></Field>
      {STATUS_HINT[type] && <Field label={`Filter (${STATUS_HINT[type]})`}><input value={status} onChange={(e) => reset(() => setStatus(e.target.value))} /></Field>}</div></Card>
    {error ? <ErrorBox msg={error} retry={reload} /> : <Card title={data?.title ?? 'Report'} actions={data && <span className="muted">Generated {fmtDT(data.generatedAt)}</span>}>
      {data && <p className="muted" style={{ marginTop: 0 }}>{Object.entries(data.filters).map(([k, v]) => `${k}: ${v}`).join(' · ')}{' · '}{Object.entries(data.summary).map(([k, v]) => `${k}: ${fmtN(v as number)}`).join(' · ')}{data.truncated && ' · output truncated'}</p>}
      <Table loading={loading} rows={data?.rows} empty="No records match these filters" cols={(data?.columns ?? []).map((c: any) => ({ key: c.key, label: c.label, render: (r: any) => fmt(r[c.key]) }))} />
      {data && <Pager data={{ page: data.page, pageSize: data.pageSize, total: data.total, totalPages: Math.max(1, Math.ceil(data.total / data.pageSize)) }} onPage={setPage} />}</Card>}
  </div>;
}
const fmt = (v: any) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) ? fmtDT(v) : v ?? '—');
