import { useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, Card, ErrorBox, Field, Modal, Pager, ReasonModal, Segmented, Table, fmtDT, fmtN, useAction, useApi, usePaged, useToast } from '../ui';

export default function Coupons() {
  const { can } = useAuth(); const toast = useToast(); const w = can('coupons.write');
  const [tab, setTab] = useState<'list' | 'redemptions'>('list');
  const { f, set, setPage } = usePaged(); const { data, loading, error, reload } = useApi('/coupons', f, { live: true });
  const [edit, setEdit] = useState<any>(null); const [del, setDel] = useState<any>(null); const [viewRed, setViewRed] = useState<any>(null);
  const toggle = async (c: any) => { try { await api.post(`/coupons/${c.id}/status`, { action: c.status === 'active' ? 'pause' : 'activate' }); reload(); } catch (e: any) { toast(e.message, 'err'); } };
  return <div className="col">
    <div className="page-h"><div><h1>Coupon management</h1><p>Coupons award non-redeemable virtual points only</p></div>{w && <button className="btn primary" onClick={() => setEdit('new')}>+ Generate coupon</button>}</div>
    <div className="tabs">{([['list', 'Coupons'], ['redemptions', 'Redemption history']] as const).map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
    {tab === 'redemptions' ? <Redemptions /> : <Card>
      <div className="toolbar"><Segmented value={f.status ?? ''} onChange={(v) => set({ status: v || undefined })} options={[{ v: '', l: 'All' }, { v: 'active', l: 'Active' }, { v: 'paused', l: 'Paused' }, { v: 'expired', l: 'Expired' }]} />
        <input className="search" placeholder="Search code…" onChange={(e) => set({ search: e.target.value || undefined })} /></div>
      {error ? <ErrorBox msg={error} retry={reload} /> : <Table loading={loading} rows={data?.items} empty="No coupons found" cols={[
        { key: 'code', label: 'Code', render: (c) => <code><b>{c.code}</b></code> }, { key: 'points', label: 'Points', align: 'right' }, { key: 'effective_status', label: 'Status', render: (c) => <Badge v={c.effective_status} /> },
        { key: 'expires_at', label: 'Expires', render: (c) => (c.expires_at ? fmtDT(c.expires_at) : 'Never') }, { key: 'used', label: 'Used / limit', render: (c) => `${fmtN(c.redeemed_count)} / ${c.max_redemptions ?? '∞'}` },
        { key: 'per_user_limit', label: 'Per user', align: 'center' }, { key: 'created_at', label: 'Created', render: (c) => fmtDT(c.created_at) },
        { key: 'a', label: 'Actions', render: (c) => <div className="row gap"><button className="btn sm" onClick={() => setViewRed(c)}>Redemptions</button>
          {w && <><button className="btn sm" onClick={() => setEdit(c)}>Edit</button><button className="btn sm" onClick={() => toggle(c)}>{c.status === 'active' ? 'Pause' : 'Activate'}</button><button className="btn sm" onClick={() => setDel(c)}>Delete</button></>}</div> }]} />}
      <Pager data={data} onPage={setPage} /></Card>}
    {edit && <CouponForm c={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onDone={() => { setEdit(null); reload(); }} />}
    {del && <ReasonModal danger needReason={false} title={`Delete ${del.code}?`} intro="The code stops working. Redemption history is kept." submitLabel="Delete coupon"
      onSubmit={async () => { try { await api.del(`/coupons/${del.id}`); toast('Coupon deleted'); reload(); return true; } catch (e: any) { toast(e.message, 'err'); return false; } }} onClose={() => setDel(null)} />}
    {viewRed && <Modal title={`Redemptions · ${viewRed.code}`} onClose={() => setViewRed(null)} wide><Redemptions couponId={viewRed.id} /></Modal>}
  </div>;
}
function Redemptions({ couponId }: { couponId?: number }) {
  const { f, setPage } = usePaged({ couponId }); const { data, loading } = useApi('/coupons/redemptions', f, { live: true });
  return <Card><Table loading={loading} rows={data?.items} empty="No redemptions yet" cols={[{ key: 'created_at', label: 'When', render: (r) => fmtDT(r.created_at) }, { key: 'code', label: 'Coupon' }, { key: 'u', label: 'User', render: (r) => `#${r.user_id} ${r.username}` }, { key: 'points', label: 'Points', align: 'right' }]} /><Pager data={data} onPage={setPage} /></Card>;
}
function CouponForm({ c, onClose, onDone }: any) {
  const loc = (s?: string) => (s ? new Date(new Date(s).getTime() - new Date(s).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');
  const [v, setV] = useState({ code: '', points: c?.points ?? 50, description: c?.description ?? '', expiresAt: loc(c?.expires_at), max: c?.max_redemptions ?? '', perUser: c?.per_user_limit ?? 1 }); const { run, busy } = useAction();
  const save = () => run(async () => {
    const body: any = { points: Number(v.points), description: v.description || null, expiresAt: v.expiresAt ? new Date(v.expiresAt).toISOString() : null, maxRedemptions: v.max === '' ? null : Number(v.max), perUserLimit: Number(v.perUser) };
    if (c) await api.patch(`/coupons/${c.id}`, body); else { if (v.code.trim()) body.code = v.code.trim(); const r = await api.post('/coupons', body); alert(`Coupon created: ${r.code}`); }
  }, c ? 'Coupon updated' : undefined).then((ok) => ok && onDone());
  return <Modal title={c ? `Edit ${c.code}` : 'Generate coupon'} onClose={onClose}>
    {!c && <Field label="Custom code (optional)" hint="Leave empty to generate one automatically"><input value={v.code} onChange={(e) => setV({ ...v, code: e.target.value.toUpperCase() })} placeholder="WELCOME50" /></Field>}
    <div className="fgrid"><Field label="Virtual points"><input type="number" min={1} value={v.points} onChange={(e) => setV({ ...v, points: e.target.value })} /></Field>
      <Field label="Expiry (optional)"><input type="datetime-local" value={v.expiresAt} onChange={(e) => setV({ ...v, expiresAt: e.target.value })} /></Field>
      <Field label="Total usage limit" hint="Empty = unlimited"><input type="number" min={1} value={v.max} onChange={(e) => setV({ ...v, max: e.target.value })} /></Field>
      <Field label="Per-user limit"><input type="number" min={1} value={v.perUser} onChange={(e) => setV({ ...v, perUser: e.target.value })} /></Field></div>
    <Field label="Description"><input value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></Field>
    <div className="row end gap"><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy} onClick={save}>{c ? 'Save' : 'Create coupon'}</button></div></Modal>;
}
