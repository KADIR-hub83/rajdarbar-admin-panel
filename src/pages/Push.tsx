import { useEffect, useRef, useState } from 'react';
import { API_ROOT, api, tokens } from '../api';
import { Card, ErrorBox, Field, Modal, Pager, Segmented, Stat, Table, fmtDT, fmtN, useAction, useApi, useDebounced, usePaged, useToast } from '../ui';

/* ───────────────────────── helpers ───────────────────────── */

type Route = { v: string; l: string };

async function uploadImage(file: File): Promise<string> {
  const fd = new FormData();
  fd.append('image', file);
  const t = tokens.get();
  const res = await fetch(`${API_ROOT}/push/upload`, { method: 'POST', headers: t ? { authorization: `Bearer ${t.accessToken}` } : {}, body: fd });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j?.error?.message ?? `Upload failed (${res.status})`);
  return j.url as string;
}

const SAMPLE: Record<string, string> = { market: 'KALYAN KING', result: '129-2*-***', open: '129', jodi: '2', close: '', bids: '3', name: 'Rahul' };
const fill = (s: string) => s.replace(/\{(\w+)\}/g, (m, k) => (k in SAMPLE ? SAMPLE[k] : m));

const tone = (s: string) => (s === 'done' ? 'good' : s === 'failed' ? 'bad' : 'warn');
const kindLabel: Record<string, string> = { manual: 'Manual', test: 'Test', open_result: 'Auto · Open result', close_result: 'Auto · Close result' };

/* ───────────────────────── notification preview ───────────────────────── */

function AppIcon({ size }: { size: number }) {
  return <span style={{ width: size, height: size, borderRadius: size * 0.28, background: 'linear-gradient(135deg,#ffcc00,#ff8a00)', color: '#111', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: size * 0.55, flexShrink: 0 }}>R</span>;
}

/** Lock-screen style preview: Android (like the Flipkart notification) or iPhone. */
export function Preview({ title, body, imageUrl }: { title: string; body: string; imageUrl?: string | null }) {
  const [os, setOs] = useState<'android' | 'ios'>('android');
  const [bad, setBad] = useState(false);
  useEffect(() => setBad(false), [imageUrl]);
  const t = title.trim() || 'Notification title';
  const b = body.trim() || 'Your message will appear here.';
  const img = imageUrl && !bad ? imageUrl : null;

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <Segmented value={os} onChange={setOs} options={[{ v: 'android', l: 'Android' }, { v: 'ios', l: 'iPhone' }]} />
      <div style={{ background: os === 'android' ? '#000' : 'linear-gradient(160deg,#3b5bdb,#9c36b5)', borderRadius: 24, padding: '22px 16px 18px', color: '#fff', minHeight: 250 }}>
        <div style={{ textAlign: os === 'ios' ? 'center' : 'left', marginBottom: 16 }}>
          <div style={{ fontSize: os === 'ios' ? 54 : 44, fontWeight: 300, lineHeight: 1 }}>8:38<small style={{ fontSize: 18 }}> PM</small></div>
          <div style={{ opacity: 0.8, marginTop: 4 }}>Fri, Dec 4</div>
        </div>

        {os === 'android' ? (
          <div style={{ background: '#3a3a3d', borderRadius: 22, padding: 14, fontFamily: 'Roboto, system-ui, sans-serif' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#c9c9cf', fontSize: 13 }}>
              <AppIcon size={24} /><span>RajDarbar · now 🔔</span><span style={{ marginLeft: 'auto' }}>⌃</span>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 8, alignItems: 'flex-start' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 15, overflowWrap: 'anywhere' }}>{t}</div>
                <div style={{ color: '#d4d4da', fontSize: 14, marginTop: 2, overflowWrap: 'anywhere' }}>{b}</div>
              </div>
              <AppIcon size={40} />
            </div>
            {img && <img src={img} alt="" onError={() => setBad(true)} style={{ width: '100%', aspectRatio: '2 / 1', objectFit: 'cover', borderRadius: 10, marginTop: 10, display: 'block' }} />}
          </div>
        ) : (
          <div style={{ background: 'rgba(255,255,255,.82)', color: '#111', borderRadius: 20, padding: 12, backdropFilter: 'blur(14px)', fontFamily: '-apple-system, system-ui, sans-serif' }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <AppIcon size={38} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, fontWeight: 600 }}><span style={{ overflowWrap: 'anywhere' }}>{t}</span><small style={{ color: '#666', fontWeight: 400 }}>now</small></div>
                <div style={{ fontSize: 14, color: '#222', overflowWrap: 'anywhere' }}>{b}</div>
              </div>
              {img && <img src={img} alt="" onError={() => setBad(true)} style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 8 }} />}
            </div>
          </div>
        )}
      </div>
      {imageUrl && bad && <div className="errbox">This image link can’t be loaded – check that it is a public https link to a JPG / PNG / WEBP.</div>}
      <small className="muted">Preview is approximate – each phone brand draws the notification a little differently.</small>
    </div>
  );
}

/* ───────────────────────── shared image + route inputs ───────────────────────── */

function ImageInput({ value, onChange, canUpload }: { value: string; onChange: (v: string) => void; canUpload: boolean }) {
  const { run, busy } = useAction();
  const file = useRef<HTMLInputElement>(null);
  return (
    <Field label="Image (optional)" hint="Wide picture (e.g. 1024×512), under 1 MB. Must be a public https link.">
      <div className="row gap">
        <input style={{ flex: 1 }} placeholder="https://…/banner.jpg" value={value} onChange={(e) => onChange(e.target.value)} />
        {canUpload && <>
          <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => {
            const f = e.target.files?.[0]; e.target.value = '';
            if (f) run(async () => onChange(await uploadImage(f)), 'Image uploaded');
          }} />
          <button type="button" className="btn" disabled={busy} onClick={() => file.current?.click()}>{busy ? 'Uploading…' : 'Upload'}</button>
        </>}
        {value && <button type="button" className="btn" onClick={() => onChange('')}>Remove</button>}
      </div>
    </Field>
  );
}

function RouteInput({ routes, value, onChange, markets }: { routes: Route[]; value: string; onChange: (v: string) => void; markets: any[] }) {
  const isMarket = value.startsWith('market');
  return (
    <div className="fgrid">
      <Field label="When tapped, open" hint="Notifications are clickable – this is the screen they open">
        <select value={isMarket ? 'market' : value} onChange={(e) => onChange(e.target.value === 'market' ? 'market:' : e.target.value)}>
          <option value="">Just open the app</option>
          {routes.map((r) => <option key={r.v} value={r.v}>{r.l}</option>)}
          <option value="market">A specific market (Predict screen)</option>
        </select>
      </Field>
      {isMarket && <Field label="Market">
        <select value={value.split(':')[1] ?? ''} onChange={(e) => onChange(`market:${e.target.value}`)}>
          <option value="">Choose market…</option>
          {markets.map((m: any) => <option key={m.id} value={m.id}>{m.displayName || m.name}</option>)}
        </select>
      </Field>}
    </div>
  );
}

/* ───────────────────────── tab 1: send ───────────────────────── */

type Draft = { title: string; body: string; imageUrl: string; route: string; audience: 'all' | 'registered' | 'users' | 'market_bidders'; users: { id: number; username: string; devices: number }[]; marketId: string; testUser: string };
const emptyDraft: Draft = { title: '', body: '', imageUrl: '', route: '', audience: 'all', users: [], marketId: '', testUser: '' };

function SendTab({ status, markets, initial, onSent }: { status: any; markets: any[]; initial: Draft | null; onSent: () => void }) {
  const [d, setD] = useState<Draft>(initial ?? emptyDraft);
  const [q, setQ] = useState('');
  const dq = useDebounced(q, 350);
  const found = useApi(dq.trim().length >= 1 ? '/push/users' : null, { q: dq.trim() });
  const { run, busy } = useAction();
  const toast = useToast();
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));

  useEffect(() => { if (initial) setD(initial); }, [initial]);

  const imageOk = !d.imageUrl || /^https:\/\/\S+$/i.test(d.imageUrl);
  const routeOk = !d.route.startsWith('market') || /^market:\d+$/.test(d.route);
  const audienceOk = d.audience === 'users' ? d.users.length > 0 : d.audience === 'market_bidders' ? !!d.marketId : true;
  const valid = d.title.trim().length >= 2 && d.body.trim().length >= 2 && imageOk && routeOk && audienceOk;

  const audience = () => d.audience === 'users' ? { type: 'users', userIds: d.users.map((u) => u.id) }
    : d.audience === 'market_bidders' ? { type: 'market_bidders', marketId: Number(d.marketId) } : { type: d.audience };
  const payload = () => ({ title: d.title.trim(), body: d.body.trim(), imageUrl: d.imageUrl.trim() || null, route: d.route || null });

  const audienceText = d.audience === 'all' ? `ALL ${fmtN(status?.devices?.active)} phones`
    : d.audience === 'registered' ? `all signed-in users (${fmtN(status?.devices?.users)})`
      : d.audience === 'users' ? `${d.users.length} selected user(s)` : 'users who bid on that market today';

  const send = () => {
    if (!window.confirm(`Send this notification to ${audienceText}?\n\n${d.title}\n${d.body}`)) return;
    run(async () => { await api.post('/push/campaigns', { ...payload(), audience: audience() }); set({ ...emptyDraft }); onSent(); }, 'Notification is being sent');
  };
  const sendTest = () => {
    const id = Number(d.testUser);
    if (!Number.isInteger(id) || id < 1) return toast('Enter the user ID to test on', 'err');
    run(() => api.post('/push/campaigns', { ...payload(), audience: { type: 'users', userIds: [id] }, test: true }), `Test sent to user #${id}`);
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(340px,1fr))', gap: 14, alignItems: 'start' }}>
      <Card title="Compose">
        <div className="col">
          <Field label={`Title (${d.title.length}/65)`}><input maxLength={65} value={d.title} onChange={(e) => set({ title: e.target.value })} placeholder="🎉 Big offer today!" /></Field>
          <Field label={`Message (${d.body.length}/240)`}><textarea rows={3} maxLength={240} value={d.body} onChange={(e) => set({ body: e.target.value })} placeholder="Open the app and check today's results." /></Field>
          <ImageInput value={d.imageUrl} onChange={(v) => set({ imageUrl: v })} canUpload={!!status?.imageUpload} />
          {!imageOk && <div className="errbox">Image link must start with https://</div>}
          <RouteInput routes={status?.routes ?? []} value={d.route} onChange={(v) => set({ route: v })} markets={markets} />

          <Field label="Send to">
            <Segmented value={d.audience} onChange={(v) => set({ audience: v })} options={[
              { v: 'all', l: 'Everyone' }, { v: 'registered', l: 'Signed-in users' }, { v: 'users', l: 'Specific users' }, { v: 'market_bidders', l: 'Market bidders' }]} />
          </Field>

          {d.audience === 'users' && <div className="col">
            <input placeholder="Search by user ID, username, email or mobile…" value={q} onChange={(e) => setQ(e.target.value)} />
            {q.trim() && found.data?.items?.length ? <div className="col" style={{ gap: 6 }}>
              {found.data.items.map((u: any) => (
                <div key={u.id} className="row gap between" style={{ border: '1px solid var(--border)', borderRadius: 10, padding: '6px 10px' }}>
                  <span><b>#{u.id}</b> {u.username} <span className="muted">{u.mobile ?? u.email ?? ''}</span> · <span className={u.devices ? '' : 'muted'}>{u.devices} phone(s)</span></span>
                  <button className="btn sm" disabled={d.users.some((x) => x.id === u.id)} onClick={() => { set({ users: [...d.users, { id: u.id, username: u.username, devices: u.devices }] }); setQ(''); }}>Add</button>
                </div>))}
            </div> : q.trim() && !found.loading ? <small className="muted">No user found</small> : null}
            <div className="row gap wrap">
              {d.users.map((u) => <span key={u.id} className="badge info" style={{ textTransform: 'none' }}>#{u.id} {u.username}{u.devices ? '' : ' (no phone)'} <a style={{ cursor: 'pointer', marginLeft: 4 }} onClick={() => set({ users: d.users.filter((x) => x.id !== u.id) })}>✕</a></span>)}
              {!d.users.length && <small className="muted">Search and add one or more users</small>}
            </div>
          </div>}

          {d.audience === 'market_bidders' && <Field label="Market" hint="Users who placed a bid in this market in the last 24 hours">
            <select value={d.marketId} onChange={(e) => set({ marketId: e.target.value })}>
              <option value="">Choose market…</option>
              {markets.map((m: any) => <option key={m.id} value={m.id}>{m.displayName || m.name}</option>)}
            </select>
          </Field>}

          <div className="row gap between wrap" style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            <div className="row gap">
              <input type="number" placeholder="Test on user ID" style={{ width: 150 }} value={d.testUser} onChange={(e) => set({ testUser: e.target.value })} />
              <button className="btn" disabled={busy || !valid} onClick={sendTest}>Send test</button>
            </div>
            <button className="btn primary" disabled={busy || !valid} onClick={send}>{busy ? 'Sending…' : 'Send notification'}</button>
          </div>
          <small className="muted">Only the phone’s notification tray is used – nothing is added to the in-app notification list. Users who turned announcements off in the app are skipped.</small>
        </div>
      </Card>

      <Card title="Live preview"><Preview title={d.title} body={d.body} imageUrl={d.imageUrl} /></Card>
    </div>
  );
}

/* ───────────────────────── tab 2: history ───────────────────────── */

function HistoryTab({ onDuplicate }: { onDuplicate: (c: any) => void }) {
  const { f, set, setPage } = usePaged({ pageSize: 15 });
  const { data, loading, error, reload } = useApi('/push/campaigns', f, { live: true });
  const [view, setView] = useState<any | null>(null);

  useEffect(() => { // while something is still sending, keep refreshing
    if (!data?.items?.some((c: any) => c.status === 'sending')) return;
    const t = setInterval(reload, 3000);
    return () => clearInterval(t);
  }, [data, reload]);

  return (
    <Card actions={<Segmented value={f.kind ?? ''} onChange={(v) => set({ kind: v || undefined })} options={[{ v: '', l: 'All' }, { v: 'manual', l: 'Manual' }, { v: 'auto', l: 'Automatic' }]} />}>
      {error ? <ErrorBox msg={error} retry={reload} /> : <Table loading={loading} rows={data?.items} empty="Nothing sent yet" cols={[
        { key: 'created_at', label: 'Sent', render: (c: any) => fmtDT(c.created_at) },
        { key: 'kind', label: 'Type', render: (c: any) => <span className="badge info" style={{ textTransform: 'none' }}>{kindLabel[c.kind] ?? c.kind}</span> },
        { key: 'title', label: 'Notification', render: (c: any) => <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {c.image_url && <img src={c.image_url} alt="" style={{ width: 54, height: 34, objectFit: 'cover', borderRadius: 6 }} />}
          <div><b>{c.title}</b><div className="muted" style={{ whiteSpace: 'normal', maxWidth: 360 }}>{c.body}</div></div></div> },
        { key: 'audience', label: 'To', render: (c: any) => c.market_name ? `Bidders · ${c.market_name}` : ({ all: 'Everyone', registered: 'Signed-in users', users: `${c.audience_detail?.userIds?.length ?? 0} user(s)`, market_bidders: 'Market bidders' } as any)[c.audience] ?? c.audience },
        { key: 'status', label: 'Status', render: (c: any) => <span className={`badge ${tone(c.status)}`} title={c.error ?? ''}>{c.status === 'done' ? 'Sent' : c.status}</span> },
        { key: 'sent', label: 'Delivered', align: 'right', render: (c: any) => <span title={c.error ?? ''}>{fmtN(c.sent)} / {fmtN(c.targets)}{c.failed ? <span style={{ color: 'var(--bad)' }}> · {c.failed} failed</span> : null}{c.invalid ? <span className="muted"> · {c.invalid} removed</span> : null}</span> },
        { key: 'created_by', label: 'By' },
        { key: 'a', label: '', render: (c: any) => <div className="row gap"><button className="btn sm" onClick={() => setView(c)}>Preview</button>{(c.kind === 'manual' || c.kind === 'test') && <button className="btn sm" onClick={() => onDuplicate(c)}>Reuse</button>}</div> },
      ]} />}
      <Pager data={data} onPage={setPage} />
      {view && <Modal title="Notification preview" onClose={() => setView(null)}>
        <Preview title={view.title} body={view.body} imageUrl={view.image_url} />
        <div className="muted" style={{ marginTop: 10 }}>Sent {fmtDT(view.created_at)} · {fmtN(view.sent)} of {fmtN(view.targets)} phones{view.error ? ` · ${view.error}` : ''}</div>
      </Modal>}
    </Card>
  );
}

/* ───────────────────────── tab 3: automatic notifications ───────────────────────── */

function TemplateEditor({ t, status, markets, onSaved }: { t: any; status: any; markets: any[]; onSaved: () => void }) {
  const [v, setV] = useState({ enabled: t.enabled as boolean, title: t.title as string, body: t.body as string, imageUrl: (t.image_url ?? '') as string, route: (t.route ?? '') as string });
  const [preview, setPreview] = useState(false);
  const { run, busy } = useAction();
  const dirty = v.enabled !== t.enabled || v.title !== t.title || v.body !== t.body || v.imageUrl !== (t.image_url ?? '') || v.route !== (t.route ?? '');
  const isResult = t.key !== 'welcome';

  return (
    <Card title={<span>{t.label} <span className={`badge ${v.enabled ? 'good' : 'bad'}`}>{v.enabled ? 'On' : 'Off'}</span></span>}
      actions={<><button className="btn sm" onClick={() => setPreview((p) => !p)}>{preview ? 'Hide preview' : 'Preview'}</button>
        <label className="row gap"><input type="checkbox" checked={v.enabled} onChange={(e) => setV({ ...v, enabled: e.target.checked })} /> Enabled</label></>}>
      <div className="col">
        <small className="muted">{t.when}{t.key === 'welcome' ? ` · Sent so far: ${fmtN(t.sent_count)}` : ''}</small>
        <Field label="Title"><input maxLength={120} value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} /></Field>
        <Field label="Message" hint={isResult ? `You can use: ${(status?.variables ?? []).join('  ')}` : undefined}><textarea rows={3} maxLength={300} value={v.body} onChange={(e) => setV({ ...v, body: e.target.value })} /></Field>
        <ImageInput value={v.imageUrl} onChange={(x) => setV({ ...v, imageUrl: x })} canUpload={!!status?.imageUpload} />
        <RouteInput routes={status?.routes ?? []} value={v.route} onChange={(x) => setV({ ...v, route: x })} markets={markets} />
        {preview && <Preview title={fill(v.title)} body={fill(v.body)} imageUrl={v.imageUrl} />}
        <div className="row end gap">
          <button className="btn primary" disabled={busy || !dirty || v.title.trim().length < 1 || v.body.trim().length < 1}
            onClick={() => run(async () => { await api.put(`/push/templates/${t.key}`, { enabled: v.enabled, title: v.title.trim(), body: v.body.trim(), imageUrl: v.imageUrl.trim(), route: v.route }); onSaved(); }, 'Saved')}>Save changes</button>
        </div>
      </div>
    </Card>
  );
}

function AutoTab({ status, markets }: { status: any; markets: any[] }) {
  const { data, loading, error, reload } = useApi('/push/templates', {});
  if (error) return <ErrorBox msg={error} retry={reload} />;
  if (loading && !data) return <div className="muted">Loading…</div>;
  return (
    <div className="col">
      <div className="card" style={{ background: 'var(--info-bg)', color: 'var(--info)' }}>
        These go out automatically – you only edit the wording. <b>Result alerts</b> reach only users who placed a bid in that market before the result came.
      </div>
      {data?.items?.map((t: any) => <TemplateEditor key={t.key + (t.updated_at ?? '')} t={t} status={status} markets={markets} onSaved={reload} />)}
    </div>
  );
}

/* ───────────────────────── page ───────────────────────── */

export default function Push() {
  const status = useApi('/push/status', {}, { live: true });
  const markets = useApi('/markets', {});
  const [tab, setTab] = useState<'send' | 'history' | 'auto'>('send');
  const [draft, setDraft] = useState<Draft | null>(null);
  const s = status.data;
  const list: any[] = markets.data?.items ?? [];

  return (
    <div className="col">
      <div className="page-h"><div><h1>Push Notifications</h1><p>Phone notifications with picture – to everyone, to selected users, or automatically on results</p></div></div>

      {s && !s.fcm?.configured && <div className="errbox">
        Android sending is <b>OFF</b> – add <code>FCM_SERVICE_ACCOUNT_B64</code> (Firebase service-account key, base64) to the backend <code>.env</code> and restart. iPhone users are not affected.
      </div>}

      <div className="grid gstat">
        <Stat label="Phones reachable" value={fmtN(s?.devices?.active)} sub={`${fmtN(s?.devices?.total)} registered`} />
        <Stat label="Android" value={fmtN(s?.devices?.android)} sub={s?.fcm?.configured ? `FCM · ${s.fcm.projectId}` : 'FCM not set up'} />
        <Stat label="iPhone" value={fmtN(s?.devices?.ios)} />
        <Stat label="Signed-in users" value={fmtN(s?.devices?.users)} />
      </div>

      <Segmented value={tab} onChange={setTab} options={[{ v: 'send', l: 'Send notification' }, { v: 'history', l: 'History' }, { v: 'auto', l: 'Automatic notifications' }]} />

      {tab === 'send' && <SendTab status={s} markets={list} initial={draft} onSent={() => { setDraft(null); setTab('history'); }} />}
      {tab === 'history' && <HistoryTab onDuplicate={(c) => {
        setDraft({ ...emptyDraft, title: c.title, body: c.body, imageUrl: c.image_url ?? '', route: c.route ?? '' });
        setTab('send');
      }} />}
      {tab === 'auto' && <AutoTab status={s} markets={list} />}
    </div>
  );
}