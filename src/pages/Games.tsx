import { useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, Card, Col, ErrorBox, Field, Modal, Pager, ReasonModal, Table, fmtDT, fmtN, useAction, useApi, usePaged, useToast } from '../ui';

const DEF = { number_min: 0, number_max: 9, stake_min: 1, stake_max: 100, parity_multiplier: 2, round_minutes: 60, max_predictions_per_round: 5 };
type Tab = 'games' | 'categories';

export default function Games() {
  const { can } = useAuth(); const [tab, setTab] = useState<Tab>('games');
  return <div className="col"><div className="page-h"><div><h1>Game management</h1><p>Games, categories, rules, schedules and round history</p></div></div>
    <div className="tabs">{(['games', 'categories'] as Tab[]).map((t) => <button key={t} className={t === tab ? 'on' : ''} onClick={() => setTab(t)}>{t === 'games' ? 'Games' : 'Categories'}</button>)}</div>
    {tab === 'games' ? <GameList canWrite={can('games.write')} /> : <Categories canWrite={can('games.write')} />}</div>;
}

function GameList({ canWrite }: { canWrite: boolean }) {
  const { f, set, setPage } = usePaged({ pageSize: 100 }); const { data, loading, error, reload } = useApi('/games', f, { live: true });
  const cats = useApi('/games/categories'); const toast = useToast(); const { can } = useAuth();
  const [edit, setEdit] = useState<any | 'new' | null>(null); const [rounds, setRounds] = useState<any | null>(null); const [del, setDel] = useState<any | null>(null);
  const setStatus = async (g: any, action: string) => { try { await api.post(`/games/${g.id}/status`, { action }); toast(`Game ${action}d`.replace('ed', 'ed')); reload(); } catch (e: any) { toast(e.message, 'err'); } };
  const cols: Col[] = [
    { key: 'name', label: 'Game', render: (g) => <div><b>{g.name}</b><div className="muted">{g.category_name ?? 'Uncategorised'}</div></div> },
    { key: 'status', label: 'Status', render: (g) => <Badge v={g.status} /> },
    { key: 'cfg', label: 'Rules summary', render: (g) => `${g.config.number_min}–${g.config.number_max} · stake ${g.config.stake_min}–${g.config.stake_max} · exact ×${g.config.exact_multiplier} · odd/even ×${g.config.parity_multiplier}` },
    { key: 'sched', label: 'Schedule', render: (g) => `Every ${g.config.round_minutes} min${g.config.window_start ? ` (${g.config.window_start}–${g.config.window_end} UTC)` : ''}` },
    { key: 'open', label: 'Open round', render: (g) => (g.open_round ? `closes ${fmtDT(g.open_round.closes_at)}` : '—') },
    { key: 'predictions', label: 'Predictions', align: 'right', render: (g) => fmtN(g.predictions) },
    { key: 'a', label: 'Actions', render: (g) => <div className="row gap">
      <button className="btn sm" onClick={() => setRounds(g)}>History</button>
      {canWrite && <><button className="btn sm" onClick={() => setEdit(g)}>Edit</button>
        {g.status !== 'active' && <button className="btn sm" onClick={() => setStatus(g, 'activate')}>Activate</button>}
        {g.status === 'active' && <button className="btn sm" onClick={() => setStatus(g, 'pause')}>Pause</button>}
        {g.status !== 'disabled' && <button className="btn sm" onClick={() => setStatus(g, 'disable')}>Disable</button>}
        <button className="btn sm" onClick={() => setDel(g)}>Delete</button></>}</div> },
  ];
  return <>
    <Card title="Games" actions={canWrite && <button className="btn primary" onClick={() => setEdit('new')}>+ Create game</button>}>
      <div className="toolbar"><select value={f.status ?? ''} onChange={(e) => set({ status: e.target.value || undefined })}><option value="">All statuses</option>{['draft', 'active', 'paused', 'disabled'].map((s) => <option key={s}>{s}</option>)}</select>
        <select value={f.categoryId ?? ''} onChange={(e) => set({ categoryId: e.target.value || undefined })}><option value="">All categories</option>{cats.data?.items.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <input className="search" placeholder="Search games…" onChange={(e) => set({ search: e.target.value || undefined })} /></div>
      {error ? <ErrorBox msg={error} retry={reload} /> : <Table cols={cols} rows={data?.items} loading={loading} empty="No games yet — create the first one" />}<Pager data={data} onPage={setPage} /></Card>
    {edit && <GameForm game={edit === 'new' ? null : edit} cats={cats.data?.items ?? []} onClose={() => setEdit(null)} onDone={() => { setEdit(null); reload(); }} />}
    {rounds && <Rounds game={rounds} onClose={() => setRounds(null)} canManage={can('predictions.manage')} />}
    {del && <ReasonModal danger needReason={false} title={`Delete “${del.name}”?`} intro="The game is removed from the app. Existing prediction history is kept." submitLabel="Delete game"
      onSubmit={async () => { try { await api.del(`/games/${del.id}`); toast('Game deleted'); reload(); return true; } catch (e: any) { toast(e.message, 'err'); return false; } }} onClose={() => setDel(null)} />}
  </>;
}

function GameForm({ game, cats, onClose, onDone }: any) {
  const c = game?.config ?? DEF; const { run, busy } = useAction();
  const [v, setV] = useState<any>({ name: game?.name ?? '', description: game?.description ?? '', categoryId: game?.category_id ?? '', rules: game?.rules ?? '', ...c, exact_multiplier: game ? c.exact_multiplier : '', window_start: c.window_start ?? '', window_end: c.window_end ?? '' });
  const num = (k: string) => (e: any) => setV({ ...v, [k]: e.target.value });
  const save = () => run(async () => {
    const config: any = {};
    for (const k of ['number_min', 'number_max', 'stake_min', 'stake_max', 'round_minutes', 'max_predictions_per_round', 'parity_multiplier']) config[k] = Number(v[k]);
    if (v.exact_multiplier !== '') config.exact_multiplier = Number(v.exact_multiplier);
    if (v.window_start && v.window_end) { config.window_start = v.window_start; config.window_end = v.window_end; }
    const body = { name: v.name, description: v.description || null, categoryId: v.categoryId ? Number(v.categoryId) : null, rules: v.rules, config };
    game ? await api.patch(`/games/${game.id}`, body) : await api.post('/games', body);
  }, game ? 'Game updated' : 'Game created (draft — activate it to start rounds)').then((ok) => ok && onDone());
  return <Modal title={game ? `Edit ${game.name}` : 'Create game'} onClose={onClose} wide>
    <div className="fgrid"><Field label="Name"><input value={v.name} onChange={num('name')} /></Field>
      <Field label="Category"><select value={v.categoryId} onChange={num('categoryId')}><option value="">None</option>{cats.map((x: any) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field></div>
    <Field label="Short description"><input value={v.description} onChange={num('description')} /></Field>
    <Field label="Game rules (shown to players)" hint="Explain how the game works and how results are decided. Minimum 20 characters."><textarea rows={4} value={v.rules} onChange={num('rules')} /></Field>
    <div className="fgrid">
      <Field label="Lowest number"><input type="number" value={v.number_min} onChange={num('number_min')} /></Field><Field label="Highest number"><input type="number" value={v.number_max} onChange={num('number_max')} /></Field>
      <Field label="Min stake (points)"><input type="number" value={v.stake_min} onChange={num('stake_min')} /></Field><Field label="Max stake (points)"><input type="number" value={v.stake_max} onChange={num('stake_max')} /></Field>
      <Field label="Exact-number multiplier" hint="Leave empty for fair odds (range size)"><input type="number" step="0.1" value={v.exact_multiplier} onChange={num('exact_multiplier')} /></Field>
      <Field label="Odd/even multiplier"><input type="number" step="0.1" value={v.parity_multiplier} onChange={num('parity_multiplier')} /></Field>
      <Field label="Round length (minutes)" hint="Schedule: a new round opens after each one settles"><input type="number" min={5} value={v.round_minutes} onChange={num('round_minutes')} /></Field>
      <Field label="Max predictions per player per round"><input type="number" min={1} value={v.max_predictions_per_round} onChange={num('max_predictions_per_round')} /></Field>
      <Field label="Daily window start (UTC, optional)"><input type="time" value={v.window_start} onChange={num('window_start')} /></Field><Field label="Daily window end (UTC, optional)"><input type="time" value={v.window_end} onChange={num('window_end')} /></Field></div>
    <p className="muted">Results are derived from a seed committed before the round opens — administrators cannot pick or change outcomes.</p>
    <div className="row end gap"><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || !v.name || v.rules.length < 20} onClick={save}>{game ? 'Save changes' : 'Create game'}</button></div></Modal>;
}

function Rounds({ game, onClose, canManage }: any) {
  const { f, setPage } = usePaged({ pageSize: 10 }); const { data, loading, reload } = useApi(`/games/${game.id}/rounds`, f, { live: true });
  const toast = useToast(); const [cancel, setCancel] = useState<any>(null);
  const settle = async (r: any) => { try { const o = await api.post(`/rounds/${r.id}/settle`); toast(`Settled — winning number ${o.result}`); reload(); } catch (e: any) { toast(e.message, 'err'); } };
  return <Modal title={`Round history · ${game.name}`} onClose={onClose} wide>
    <Table loading={loading} rows={data?.items} cols={[
      { key: 'id', label: 'Round' }, { key: 'status', label: 'Status', render: (r) => <Badge v={r.status} /> }, { key: 'closes_at', label: 'Closes', render: (r) => fmtDT(r.closes_at) },
      { key: 'result_number', label: 'Result', render: (r) => r.result_number ?? '—' }, { key: 'predictions', label: 'Predictions', align: 'right' }, { key: 'points_staked', label: 'Staked', align: 'right' },
      { key: 'commitment', label: 'Commitment (sha256)', render: (r) => <code title={r.commitment}>{r.commitment.slice(0, 12)}…</code> },
      { key: 'seed', label: 'Revealed seed', render: (r) => (r.seed ? <code title={r.seed}>{r.seed.slice(0, 12)}…</code> : r.status === 'cancelled' ? r.cancel_reason : 'hidden until settled') },
      { key: 'a', label: '', render: (r) => r.status === 'open' && canManage && <div className="row gap"><button className="btn sm" onClick={() => settle(r)}>Settle now</button><button className="btn sm" onClick={() => setCancel(r)}>Cancel</button></div> }]} />
    <Pager data={data} onPage={setPage} />
    {cancel && <ReasonModal danger title={`Cancel round ${cancel.id}`} intro="All stakes in this round are refunded to players through the ledger." submitLabel="Cancel round & refund"
      onSubmit={async (reason) => { try { const o = await api.post(`/rounds/${cancel.id}/cancel`, { reason }); toast(`Round cancelled, ${o.refunded} stakes refunded`); reload(); return true; } catch (e: any) { toast(e.message, 'err'); return false; } }} onClose={() => setCancel(null)} />}</Modal>;
}

function Categories({ canWrite }: { canWrite: boolean }) {
  const { data, loading, reload } = useApi('/games/categories'); const toast = useToast(); const [edit, setEdit] = useState<any>(null);
  const { run, busy } = useAction(); const [v, setV] = useState({ name: '', description: '', sortOrder: 0 });
  const open = (c: any) => { setV({ name: c?.name ?? '', description: c?.description ?? '', sortOrder: c?.sort_order ?? 0 }); setEdit(c ?? 'new'); };
  const save = () => run(async () => { const b = { name: v.name, description: v.description || null, sortOrder: Number(v.sortOrder) }; edit === 'new' ? await api.post('/games/categories', b) : await api.patch(`/games/categories/${edit.id}`, b); }, 'Saved').then((ok) => { if (ok) { setEdit(null); reload(); } });
  return <Card title="Game categories" actions={canWrite && <button className="btn primary" onClick={() => open(null)}>+ Add category</button>}>
    <Table loading={loading} rows={data?.items} empty="No categories yet" cols={[{ key: 'name', label: 'Name' }, { key: 'description', label: 'Description' }, { key: 'sort_order', label: 'Order' }, { key: 'games', label: 'Games', align: 'right' },
      { key: 'a', label: '', render: (c) => canWrite && <div className="row gap"><button className="btn sm" onClick={() => open(c)}>Edit</button>
        <button className="btn sm" onClick={async () => { if (!confirm(`Delete category “${c.name}”?`)) return; try { await api.del(`/games/categories/${c.id}`); toast('Category deleted'); reload(); } catch (e: any) { toast(e.message, 'err'); } }}>Delete</button></div> }]} />
    {edit && <Modal title={edit === 'new' ? 'Add category' : 'Edit category'} onClose={() => setEdit(null)}>
      <Field label="Name"><input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} autoFocus /></Field><Field label="Description"><input value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></Field>
      <Field label="Sort order"><input type="number" value={v.sortOrder} onChange={(e) => setV({ ...v, sortOrder: Number(e.target.value) })} /></Field>
      <div className="row end gap"><button className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn primary" disabled={busy || v.name.trim().length < 2} onClick={save}>Save</button></div></Modal>}
  </Card>;
}
