import { useMemo, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Card, ErrorBox, Field, Modal, ReasonModal, Segmented, Table, fmtDT, useAction, useApi, useToast } from '../ui';

type Filter = '' | 'visible' | 'hidden' | 'scraped' | 'custom';

const ago = (iso?: string | null) => {
  if (!iso) return 'never';
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} d ago`;
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** "Today · 4 Dec" / "Yesterday · 3 Dec" (IST) – which day a result is from */
const dayLabel = (iso: string) => {
  const IST = 330 * 60_000;
  const day = (ms: number) => new Date(ms + IST).toISOString().slice(0, 10);
  const t = new Date(iso).getTime();
  const diff = Math.round((Date.parse(day(Date.now())) - Date.parse(day(t))) / 86_400_000);
  const d = new Date(t + IST);
  return `${diff <= 0 ? 'Today' : diff === 1 ? 'Yesterday' : `${diff} days ago`} · ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
};

export default function Markets() {
  const { can } = useAuth(); const toast = useToast(); const w = can('markets.write');
  const { data, loading, error, reload } = useApi('/markets', undefined, { live: true });
  const { run, busy } = useAction();
  const [filter, setFilter] = useState<Filter>('');
  const [search, setSearch] = useState('');
  const [edit, setEdit] = useState<any>(null);
  const [adding, setAdding] = useState(false);
  const [del, setDel] = useState<any>(null);

  const rows: any[] = useMemo(() => (data?.items ?? []).filter((m: any) => {
    if (search && !`${m.name} ${m.displayName ?? ''}`.toLowerCase().includes(search.toLowerCase())) return false;
    if (filter === 'visible') return m.visible;
    if (filter === 'hidden') return !m.visible;
    if (filter === 'scraped' || filter === 'custom') return m.source === filter;
    return true;
  }), [data, search, filter]);

  const sc = data?.scraper;
  const toggle = (m: any) => run(async () => { await api.patch(`/markets/${m.id}`, { visible: !m.visible }); reload(); });
  const toggleHoliday = (m: any) => run(async () => { await api.patch(`/markets/${m.id}`, { holiday: !m.holiday }); reload(); }, m.holiday ? 'Market is open again' : 'Marked as holiday – market closed in the app');
  const bulk = (visible: boolean) => {
    if (!rows.length || !confirm(`${visible ? 'Show' : 'Hide'} all ${rows.length} market(s) currently listed?`)) return;
    run(async () => { await api.post('/markets/bulk-visibility', { ids: rows.map((m) => m.id), visible }); reload(); }, visible ? 'Markets are now visible in the app' : 'Markets are now hidden');
  };
  const fetchNow = () => run(async () => {
    const r = await api.post('/markets/refresh');
    toast(r.ok ? `Fetched ${r.found} markets (${r.created} new, ${r.updated} updated)` : 'Fetch failed — every source returned nothing', r.ok ? 'ok' : 'err');
    reload();
  });

  return <div className="col">
    <div className="page-h">
      <div>
        <h1>Market management</h1>
        <p>{sc ? <>Auto-fetch {sc.enabled ? `ON · every ${sc.intervalMinutes} min` : 'OFF'} · last fetch {ago(sc.last?.at)}{sc.last ? ` (${sc.last.status})` : ''}{!sc.defaultVisible ? ' · new markets start hidden' : ''}</> : 'Only markets switched ON here appear in the app'}</p>
        {sc?.last && <p>{sc.last.sources.map((s: any) => <span key={s.host} style={{ marginRight: 12 }} title={s.error}>{s.ok ? '●' : '○'} {s.host} ({s.ok ? s.count : 'failed'})</span>)}</p>}
      </div>
      {w && <div className="row gap"><button className="btn" disabled={busy} onClick={fetchNow}>↻ Fetch now</button><button className="btn primary" onClick={() => setAdding(true)}>+ Custom market</button></div>}
    </div>

    <Card>
      <div className="toolbar">
        <Segmented value={filter} onChange={(v: any) => setFilter(v)} options={[{ v: '', l: 'All' }, { v: 'visible', l: 'In app' }, { v: 'hidden', l: 'Hidden' }, { v: 'scraped', l: 'Fetched' }, { v: 'custom', l: 'Custom' }]} />
        <input className="search" placeholder="Search market…" value={search} onChange={(e) => setSearch(e.target.value)} />
        {w && <div className="row gap"><button className="btn sm" disabled={busy || !rows.length} onClick={() => bulk(true)}>Show all listed</button><button className="btn sm" disabled={busy || !rows.length} onClick={() => bulk(false)}>Hide all listed</button></div>}
      </div>
      {error ? <ErrorBox msg={error} retry={reload} /> : <Table loading={loading} rows={rows} empty="No markets yet — press “Fetch now” or add a custom market" cols={[
        { key: 'visible', label: 'In app', render: (m: any) => w
          ? <button className={`btn sm ${m.visible ? 'primary' : ''}`} disabled={busy} onClick={() => toggle(m)}>{m.visible ? 'Visible' : 'Hidden'}</button>
          : (m.visible ? 'Visible' : 'Hidden') },
        { key: 'name', label: 'Market', render: (m: any) => <><b>{m.displayName || m.name}</b>{m.displayName && <div><small>{m.name}</small></div>}</> },
        { key: 'time', label: 'Time', render: (m: any) => m.time || '—' },
        { key: 'result', label: 'Result', render: (m: any) => <>
          {m.result ? <code><b>{m.result}</b></code> : <small>pending</small>}
          {m.result && m.resultUpdatedAt ? <div><small style={{ color: m.resultIsToday ? undefined : '#d97706' }}>{dayLabel(m.resultUpdatedAt)}{m.resultIsToday ? '' : ' · old – app shows ***'}</small></div> : null}
          {!m.result && m.prevResult && m.prevResultAt ? <div><small>Last: {dayLabel(m.prevResultAt)} · {m.prevResult}</small></div> : null}
        </> },
        { key: 'holiday', label: 'Today', render: (m: any) => w
          ? <button className={`btn sm ${m.holiday ? 'primary' : ''}`} disabled={busy} title={m.holiday ? 'Click to open the market again' : 'Click to mark today as holiday (market closed)'} onClick={() => toggleHoliday(m)}>{m.holiday ? 'Holiday' : m.holidayToday ? 'Weekly off' : 'Open'}</button>
          : (m.holidayToday ? 'Holiday' : 'Open') },
        { key: 'source', label: 'Type', render: (m: any) => (m.source === 'custom' ? 'Custom' : 'Fetched') },
        { key: 'resultMode', label: 'Result mode', render: (m: any) => (m.source === 'custom' ? '—' : m.resultMode === 'manual' ? 'Manual' : 'Auto') },
        { key: 'resultUpdatedAt', label: 'Result updated', render: (m: any) => (m.resultUpdatedAt ? fmtDT(m.resultUpdatedAt) : '—') },
        { key: 'sortOrder', label: 'Order', align: 'center' },
        { key: 'a', label: 'Actions', render: (m: any) => w ? <div className="row gap"><button className="btn sm" onClick={() => setEdit(m)}>Edit</button>{m.source === 'custom' && <button className="btn sm" onClick={() => setDel(m)}>Delete</button>}</div> : null },
      ]} />}
    </Card>

    {edit && <EditForm m={edit} onClose={() => setEdit(null)} onDone={() => { setEdit(null); reload(); }} />}
    {adding && <AddForm onClose={() => setAdding(false)} onDone={() => { setAdding(false); reload(); }} />}
    {del && <ReasonModal danger needReason={false} title={`Delete ${del.name}?`} intro="This custom market will be removed from the app." submitLabel="Delete market"
      onSubmit={async () => { try { await api.del(`/markets/${del.id}`); toast('Market deleted'); reload(); return true; } catch (e: any) { toast(e.message, 'err'); return false; } }} onClose={() => setDel(null)} />}
  </div>;
}

function EditForm({ m, onClose, onDone }: any) {
  const { run, busy } = useAction();
  const [v, setV] = useState({ displayName: m.displayName ?? '', time: m.time ?? '', sortOrder: String(m.sortOrder ?? 0), openPanna: m.openPanna ?? '', jodi: m.jodi ?? '', closePanna: m.closePanna ?? '', holiday: !!m.holiday, offDays: (m.offDays ?? []) as number[] });
  const changed = v.openPanna !== (m.openPanna ?? '') || v.jodi !== (m.jodi ?? '') || v.closePanna !== (m.closePanna ?? '');
  const save = () => run(async () => {
    await api.patch(`/markets/${m.id}`, {
      displayName: v.displayName.trim() || null, time: v.time.trim(), sortOrder: Number(v.sortOrder) || 0, holiday: v.holiday, offDays: v.offDays,
      ...(changed ? { openPanna: v.openPanna.trim(), jodi: v.jodi.trim(), closePanna: v.closePanna.trim() } : {}),
    });
  }, 'Market updated').then((ok) => ok && onDone());
  const backToAuto = () => run(async () => { await api.patch(`/markets/${m.id}`, { resultMode: 'auto' }); }, 'Result will update automatically again').then((ok) => ok && onDone());
  return <Modal title={`Edit ${m.name}`} onClose={onClose}>
    <Field label="Display name in app" hint="Optional — leave empty to use the original name"><input value={v.displayName} onChange={(e) => setV({ ...v, displayName: e.target.value })} placeholder={m.name} /></Field>
    <div className="fgrid">
      <Field label="Time"><input value={v.time} onChange={(e) => setV({ ...v, time: e.target.value })} placeholder="10:00 AM - 11:00 AM" /></Field>
      <Field label="Order" hint="0 = first"><input type="number" min={0} value={v.sortOrder} onChange={(e) => setV({ ...v, sortOrder: e.target.value })} /></Field>
      <Field label="Open panna"><input maxLength={3} value={v.openPanna} onChange={(e) => setV({ ...v, openPanna: e.target.value })} placeholder="123" /></Field>
      <Field label="Jodi"><input maxLength={2} value={v.jodi} onChange={(e) => setV({ ...v, jodi: e.target.value })} placeholder="45" /></Field>
      <Field label="Close panna"><input maxLength={3} value={v.closePanna} onChange={(e) => setV({ ...v, closePanna: e.target.value })} placeholder="678" /></Field>
    </div>
    <label className="row gap"><input type="checkbox" checked={v.holiday} onChange={(e) => setV({ ...v, holiday: e.target.checked })} /> Holiday – market closed in the app until I untick this</label>
    <Field label="Weekly off days" hint="The market stays closed on the ticked days">
      <div className="row gap">{DAYS.map((d, i) => <label key={d} className="row gap"><input type="checkbox" checked={v.offDays.includes(i)} onChange={(e) => setV({ ...v, offDays: e.target.checked ? [...v.offDays, i] : v.offDays.filter((x) => x !== i) })} /> {d}</label>)}</div>
    </Field>
    {m.source === 'scraped' && <p><small>{m.resultMode === 'manual'
      ? 'Result is manual — auto-fetch will not overwrite it.'
      : 'Entering a result here switches this market to manual mode.'}</small></p>}
    <div className="row end gap">
      {m.source === 'scraped' && m.resultMode === 'manual' && <button className="btn" disabled={busy} onClick={backToAuto}>Return to auto-fetch</button>}
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn primary" disabled={busy} onClick={save}>Save</button>
    </div>
  </Modal>;
}

function AddForm({ onClose, onDone }: any) {
  const { run, busy } = useAction();
  const [v, setV] = useState({ name: '', time: '', openPanna: '', jodi: '', closePanna: '', visible: true });
  const save = () => run(async () => { await api.post('/markets', { ...v, name: v.name.trim(), time: v.time.trim() }); }, 'Custom market added').then((ok) => ok && onDone());
  return <Modal title="Add custom market" onClose={onClose}>
    <Field label="Market name"><input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></Field>
    <div className="fgrid">
      <Field label="Time"><input value={v.time} onChange={(e) => setV({ ...v, time: e.target.value })} placeholder="10:00 AM - 11:00 AM" /></Field>
      <Field label="Open panna"><input maxLength={3} value={v.openPanna} onChange={(e) => setV({ ...v, openPanna: e.target.value })} /></Field>
      <Field label="Jodi"><input maxLength={2} value={v.jodi} onChange={(e) => setV({ ...v, jodi: e.target.value })} /></Field>
      <Field label="Close panna"><input maxLength={3} value={v.closePanna} onChange={(e) => setV({ ...v, closePanna: e.target.value })} /></Field>
    </div>
    <label className="row gap"><input type="checkbox" checked={v.visible} onChange={(e) => setV({ ...v, visible: e.target.checked })} /> Show in app immediately</label>
    <div className="row end gap"><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || v.name.trim().length < 3} onClick={save}>Add market</button></div>
  </Modal>;
}