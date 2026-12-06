import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Card, ErrorBox, Field, Modal, Pager, ReasonModal, Spinner, Table, fmtDT, useAction, useApi, usePaged, useToast } from '../ui';

type Row = { key: string; label: string; group: 'single' | 'jodi' | 'panna' | 'sangam'; stake: number; reward: number; enabled: boolean; sortOrder: number; core: boolean };
const GROUPS = ['single', 'jodi', 'panna', 'sangam'] as const;
const KEY_RE = /^[a-z][a-z0-9_]{1,39}$/;
const same = (a: Row[], b: Row[]) => JSON.stringify(a) === JSON.stringify(b);

export default function ChartRates() {
  const { can } = useAuth(); const w = can('chartrates.write'); const toast = useToast();
  const [tab, setTab] = useState<'rates' | 'history'>('rates');
  const { data, loading, error, reload } = useApi('/chart-rates', {}, { live: true });
  const [draft, setDraft] = useState<Row[]>([]);
  const [base, setBase] = useState<Row[]>([]);      // last published rows
  const version = useRef(0);
  const [stale, setStale] = useState(false);       // someone else published while we have unsaved edits
  const [note, setNote] = useState('');
  const [confirm, setConfirm] = useState(false); const [adding, setAdding] = useState(false); const [del, setDel] = useState<Row | null>(null);
  const { run, busy } = useAction();

  const dirty = useMemo(() => !same(draft, base), [draft, base]);

  useEffect(() => {
    if (!data) return;
    const rows: Row[] = data.items;
    if (version.current !== data.version) {
      if (dirty && version.current !== 0) { setStale(true); return; } // never overwrite unsaved edits silently
      setDraft(rows); setBase(rows); version.current = data.version; setStale(false);
    }
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  const patch = (k: string, p: Partial<Row>) => setDraft((d) => d.map((r) => (r.key === k ? { ...r, ...p } : r)));
  const discard = () => { setDraft(base); setStale(false); if (data && data.version !== version.current) { setBase(data.items); setDraft(data.items); version.current = data.version; } };

  const problems = useMemo(() => {
    const out: string[] = [];
    for (const r of draft) {
      if (!Number.isInteger(r.stake) || r.stake < 1) out.push(`${r.label}: base points must be a whole number ≥ 1`);
      if (!Number.isInteger(r.reward) || r.reward < 1) out.push(`${r.label}: reward must be a whole number ≥ 1`);
      if (r.label.trim().length < 2) out.push(`${r.key}: name is too short`);
    }
    if (draft.length && !draft.some((r) => r.enabled)) out.push('At least one category must stay enabled');
    return out;
  }, [draft]);

  const publish = async () => {
    try {
      const r = await api.put('/chart-rates', { expectedVersion: version.current, note: note || undefined, items: draft.map(({ core, ...x }) => x) });
      setDraft(r.items); setBase(r.items); version.current = r.version; setNote(''); setStale(false); toast('Rates published — live in the app now');
      return true;
    } catch (e: any) { toast(e.message, 'err'); if (e.code === 'VERSION_CONFLICT') { setStale(true); reload(); } return false; }
  };

  if (loading && !data) return <Spinner />;
  if (error && !data) return <ErrorBox msg={error} retry={reload} />;

  return <div className="col">
    <div className="page-h"><div><h1>Chart rate management</h1><p>Rates shown in the app. Publishing updates every connected user instantly. Virtual points only.</p></div>
      {w && tab === 'rates' && <div className="row gap"><button className="btn" onClick={() => setAdding(true)}>+ Add category</button>
        <button className="btn primary" disabled={!dirty || problems.length > 0 || busy} onClick={() => setConfirm(true)}>Publish changes</button></div>}</div>
    <div className="tabs">{([['rates', 'Current rates'], ['history', 'Update history']] as const).map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>

    {tab === 'history' ? <History /> : <Card title={`Published version ${version.current} · updated ${fmtDT(data?.updatedAt)}`}>
      {stale && <div className="errbox">Someone else published newer rates. <button className="btn sm" onClick={discard}>Discard my edits &amp; load latest</button></div>}
      {problems.length > 0 && <div className="errbox">{problems.map((p) => <div key={p}>{p}</div>)}</div>}
      <Table rows={draft.map((r) => ({ ...r, id: r.key }))} empty="No categories" cols={[
        { key: 'label', label: 'Category', render: (r: Row) => <input disabled={!w} value={r.label} maxLength={40} onChange={(e) => patch(r.key, { label: e.target.value })} /> },
        { key: 'group', label: 'Group', render: (r: Row) => <select disabled={!w} value={r.group} onChange={(e) => patch(r.key, { group: e.target.value as Row['group'] })}>{GROUPS.map((g) => <option key={g}>{g}</option>)}</select> },
        { key: 'stake', label: 'Base points', render: (r: Row) => <input type="number" min={1} disabled={!w} value={r.stake} onChange={(e) => patch(r.key, { stake: Number(e.target.value) })} style={{ width: 110 }} /> },
        { key: 'reward', label: 'Reward points', render: (r: Row) => <input type="number" min={1} disabled={!w} value={r.reward} onChange={(e) => patch(r.key, { reward: Number(e.target.value) })} style={{ width: 130 }} /> },
        { key: 'sortOrder', label: 'Order', render: (r: Row) => <input type="number" min={0} disabled={!w} value={r.sortOrder} onChange={(e) => patch(r.key, { sortOrder: Number(e.target.value) })} style={{ width: 70 }} /> },
        { key: 'enabled', label: 'Shown in app', align: 'center', render: (r: Row) => <input type="checkbox" disabled={!w} checked={r.enabled} onChange={(e) => patch(r.key, { enabled: e.target.checked })} /> },
        { key: 'a', label: '', render: (r: Row) => w && !r.core ? <button className="btn sm" onClick={() => setDel(r)}>Delete</button> : <small className="muted">{r.core ? 'core' : ''}</small> },
      ]} />
    </Card>}

    {confirm && <ReasonModal needReason={false} title="Publish these rates?" intro="Every user with the app open will see the new rates immediately." submitLabel="Publish"
      onSubmit={publish} onClose={() => setConfirm(false)}>
      <Field label="Note (optional, saved in history)"><input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} /></Field></ReasonModal>}
    {adding && <AddCategory taken={draft.map((d) => d.key)} nextOrder={Math.max(0, ...draft.map((d) => d.sortOrder)) + 1}
      onAdd={(r) => { setDraft((d) => [...d, r]); setAdding(false); }} onClose={() => setAdding(false)} />}
    {del && <ReasonModal danger needReason={false} title={`Delete “${del.label}”?`} intro="The category is removed permanently. The change is kept in history and the audit log." submitLabel="Delete category"
      onSubmit={async () => { try { const r = await api.del(`/chart-rates/${del.key}`); setDraft(r.items); setBase(r.items); version.current = r.version; toast('Category deleted'); return true; } catch (e: any) { toast(e.message, 'err'); return false; } }} onClose={() => setDel(null)} />}
  </div>;
}

function AddCategory({ taken, nextOrder, onAdd, onClose }: { taken: string[]; nextOrder: number; onAdd: (r: Row) => void; onClose: () => void }) {
  const [v, setV] = useState({ label: '', key: '', group: 'single' as Row['group'], stake: 10, reward: 100 });
  const key = v.key || v.label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
  const err = !KEY_RE.test(key) ? 'Key must start with a letter (a–z, 0–9, _)' : taken.includes(key) ? 'This key already exists' : v.label.trim().length < 2 ? 'Enter a name' : '';
  return <Modal title="Add category" onClose={onClose}>
    <Field label="Name"><input value={v.label} maxLength={40} onChange={(e) => setV({ ...v, label: e.target.value })} autoFocus /></Field>
    <Field label="Key" hint="Auto-generated from the name. Cannot be changed later."><input value={key} onChange={(e) => setV({ ...v, key: e.target.value.toLowerCase() })} /></Field>
    <div className="fgrid"><Field label="Group"><select value={v.group} onChange={(e) => setV({ ...v, group: e.target.value as Row['group'] })}>{GROUPS.map((g) => <option key={g}>{g}</option>)}</select></Field>
      <Field label="Base points"><input type="number" min={1} value={v.stake} onChange={(e) => setV({ ...v, stake: Number(e.target.value) })} /></Field>
      <Field label="Reward points"><input type="number" min={1} value={v.reward} onChange={(e) => setV({ ...v, reward: Number(e.target.value) })} /></Field></div>
    {err && v.label && <div className="errbox">{err}</div>}
    <div className="row end gap"><button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn primary" disabled={!!err} onClick={() => onAdd({ key, label: v.label.trim(), group: v.group, stake: v.stake, reward: v.reward, enabled: true, sortOrder: nextOrder, core: false })}>Add to draft</button></div>
  </Modal>;
}

function History() {
  const { f, setPage } = usePaged({ pageSize: 20 }); const { data, loading, error, reload } = useApi('/chart-rates/history', f, { live: true });
  if (error && !data) return <ErrorBox msg={error} retry={reload} />;
  const fmt = (x: any) => (x ? `${x.stake}→${x.reward}${x.enabled ? '' : ' (hidden)'}` : '—');
  return <Card><Table loading={loading} rows={data?.items} empty="No updates yet" cols={[
    { key: 'version', label: 'Version', render: (r: any) => `v${r.version}` },
    { key: 'createdAt', label: 'When', render: (r: any) => fmtDT(r.createdAt) },
    { key: 'admin', label: 'Updated by', render: (r: any) => r.admin ? `${r.admin.name} (${r.admin.email})` : r.adminId ? `#${r.adminId}` : 'system' },
    { key: 'changes', label: 'Changes', render: (r: any) => <div>{r.changes.map((c: any) => <div key={c.key}><b>{c.label}</b>: {fmt(c.from)} → {c.to ? fmt(c.to) : 'deleted'}</div>)}</div> },
    { key: 'note', label: 'Note' },
  ]} /><Pager data={data} onPage={setPage} /></Card>;
}