import { ReactNode, useState } from 'react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  ArrowDownLeft, ArrowUpRight, Bell, BellRing, CalendarDays, ChevronLeft, ChevronRight, CircleCheck, CircleX, Clock, Coins,
  CreditCard, Gamepad2, Gavel, Headset, Landmark, LayoutGrid, Send, Target, TrendingDown, TrendingUp, UserPlus, UsersRound, Wallet,
  Smartphone, HeartPulse, ClipboardList, ChartPie,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuth } from '../auth';
import { Card, ErrorBox, Spinner, fmtN, todayStr, useApi } from '../ui';

/* ───────── helpers ───────── */
type Tone = 'green' | 'red' | 'blue' | 'violet' | 'amber' | 'cyan' | 'pink' | 'slate';
const axis = { fontSize: 11, fill: 'var(--muted)' };
const tip = { contentStyle: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, color: 'var(--text)' } };
const short = (d: string) => d?.slice(5);
const grid = <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />;
const inr = (n?: number | null) => (n === null || n === undefined ? '—' : `₹${Number(n).toLocaleString('en-IN')}`);
const sum = (a?: any[], k = 'value') => (a ?? []).reduce((s, x) => s + (Number(x?.[k]) || 0), 0);
const shiftDay = (d: string, n: number) => { const x = new Date(`${d}T00:00:00`); x.setDate(x.getDate() + n); return new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const daysBetween = (a: string, b: string) => Math.round((new Date(`${b}T00:00:00`).getTime() - new Date(`${a}T00:00:00`).getTime()) / 86400000) + 1;
const localDay = (s?: string) => (s ? new Date(s).toLocaleDateString('en-CA') : '');
const pct = (cur: number, prev: number) => (prev === 0 ? (cur === 0 ? 0 : null) : ((cur - prev) / Math.abs(prev)) * 100);
const label = (from: string, to: string) => {
  const t = todayStr();
  if (from === to) return from === t ? 'Today' : from === todayStr(-1) ? 'Yesterday' : from;
  return `${from} → ${to}`;
};

/* ───────── tile ───────── */
type TileProps = {
  to: string; icon: LucideIcon; label: string; value: ReactNode; sub?: ReactNode; tone: Tone; loading?: boolean;
  spark?: any[]; delta?: number | null; upIsGood?: boolean; hide?: boolean;
};
function Tile({ to, icon: Icon, label, value, sub, tone, loading, spark, delta, upIsGood = true, hide }: TileProps) {
  if (hide) return null;
  const good = delta === undefined || delta === null ? null : delta === 0 ? null : (delta > 0) === upIsGood;
  return <Link to={to} className={`ov-tile t-${tone}`} aria-label={`${label}: open page`}>
    <div className="ov-tile-top">
      <span className="ov-ico"><Icon size={18} strokeWidth={2} /></span>
      <span className="ov-go"><ArrowUpRight size={15} /></span>
    </div>
    <div className="ov-l">{label}</div>
    <div className="ov-v">{loading ? <span className="ov-skel" /> : value}</div>
    <div className="ov-foot">
      {sub && <span className="ov-s">{sub}</span>}
      {delta !== undefined && delta !== null && delta !== 0 && <span className={`ov-delta ${good ? 'up' : 'down'}`}>{delta > 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}{Math.abs(delta).toFixed(0)}%</span>}
    </div>
    {spark && spark.length > 1 && <div className="ov-spark" aria-hidden="true"><ResponsiveContainer width="100%" height="100%"><AreaChart data={spark} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}><Area dataKey="value" stroke="var(--tc)" fill="var(--tc)" fillOpacity={0.18} strokeWidth={1.6} isAnimationActive={false} /></AreaChart></ResponsiveContainer></div>}
  </Link>;
}

function Section({ title, icon: Icon, to, children }: { title: string; icon: LucideIcon; to?: string; children: ReactNode }) {
  return <section className="ov-sec">
    <div className="ov-sec-h"><h2><Icon size={16} /> {title}</h2>{to && <Link to={to} className="ov-more">Open page <ChevronRight size={14} /></Link>}</div>
    <div className="ov-grid">{children}</div>
  </section>;
}

/* ───────── date bar ───────── */
function DateBar({ from, to, setRange }: { from: string; to: string; setRange: (f: string, t: string) => void }) {
  const today = todayStr(); const span = daysBetween(from, to);
  const step = (dir: -1 | 1) => {
    let f = shiftDay(from, dir * span), t = shiftDay(to, dir * span);
    if (t > today) { t = today; f = shiftDay(t, -(span - 1)); }
    setRange(f, t);
  };
  const is = (f: string, t: string) => from === f && to === t;
  const chips: [string, string, string][] = [['Today', today, today], ['Yesterday', todayStr(-1), todayStr(-1)], ['7 days', todayStr(-6), today], ['30 days', todayStr(-29), today]];
  return <div className="ov-date">
    <div className="ov-date-nav">
      <button className="icon-btn" aria-label="Previous period" onClick={() => step(-1)}><ChevronLeft size={17} /></button>
      <label className="ov-date-pick"><CalendarDays size={16} />
        <input type="date" value={from} max={to} onChange={(e) => e.target.value && setRange(e.target.value, to < e.target.value ? e.target.value : to)} aria-label="From date" />
        {from !== to && <><span>→</span><input type="date" value={to} min={from} max={today} onChange={(e) => e.target.value && setRange(from, e.target.value)} aria-label="To date" /></>}
      </label>
      <button className="icon-btn" aria-label="Next period" disabled={to >= today} onClick={() => step(1)}><ChevronRight size={17} /></button>
    </div>
    <div className="seg">{chips.map(([l, f, t]) => <button key={l} className={is(f, t) ? 'on' : ''} onClick={() => setRange(f, t)}>{l}</button>)}</div>
    {from === to && <button className="btn sm" onClick={() => setRange(from, shiftDay(from, 6) > today ? today : shiftDay(from, 6))}>+ Add range</button>}
    {from !== to && <button className="btn sm" onClick={() => setRange(from, from)}>Single day</button>}
  </div>;
}

/* ───────── page ───────── */
export default function Overview() {
  const { can } = useAuth();
  const [{ from, to }, setR] = useState({ from: todayStr(), to: todayStr() });
  const setRange = (f: string, t: string) => setR({ from: f, to: t });
  const span = daysBetween(from, to);
  const pFrom = shiftDay(from, -span), pTo = shiftDay(from, -1);

  const ov = useApi<any>('/analytics/overview', {}, { live: true });
  const today = useApi<any>('/analytics/today', {}, { live: true });
  const ch = useApi<any>('/analytics/charts', { range: 'custom', from, to }, { live: true });
  const prev = useApi<any>('/analytics/charts', { range: 'custom', from: pFrom, to: pTo });
  const bids = useApi<any>(can('predictions.read') ? '/bids/summary' : null, { from, to }, { live: true });
  const pts = useApi<any>(can('points.read') ? '/points/summary' : null, {}, { live: true });
  const funds = useApi<any>(can('funds.read') ? '/funds/summary' : null, { from, to }, { live: true });
  const wd = useApi<any>(can('withdrawals.read') ? '/withdrawals/summary' : null, { from, to }, { live: true });
  const push = useApi<any>(can('notifications.write') ? '/push/campaigns' : null, { page: 1, pageSize: 100 }, { live: true });
  const pstat = useApi<any>(can('notifications.write') ? '/push/status' : null, {}, { live: true });
  const inapp = useApi<any>(can('notifications.write') ? '/notifications' : null, { page: 1, pageSize: 100 }, { live: true });
  const games = useApi<any>(can('games.read') ? '/games' : null, { page: 1, pageSize: 100 });
  const markets = useApi<any>(can('markets.read') ? '/markets' : null, {});

  const o = ov.data, c = ch.data, pc = prev.data, bt = bids.data?.totals;

  /* range-aware numbers (from charts) + previous period for % change */
  const newUsers = sum(c?.dailyRegistrations), newUsersP = sum(pc?.dailyRegistrations);
  const predTotal = sum(c?.dailyPredictions, 'total'), predTotalP = sum(pc?.dailyPredictions, 'total');
  const predWon = sum(c?.dailyPredictions, 'won'), predLost = sum(c?.dailyPredictions, 'lost');
  const issued = sum(c?.pointsIssued), issuedP = sum(pc?.pointsIssued);
  const used = sum(c?.pointsUsed), usedP = sum(pc?.pointsUsed);
  const d = (cur: number, p: number) => (pc ? pct(cur, p) : undefined);

  /* game profit / loss : what users lost minus what users won */
  const lostPts = Number(bt?.lost_points ?? 0), wonPts = Number(bt?.won_points ?? 0);
  const net = lostPts - wonPts; const profit = net >= 0;

  /* cash flow */
  const fAdded = Number(funds.data?.total_amount ?? funds.data?.total ?? 0), wOut = Number(wd.data?.total_amount ?? wd.data?.total ?? 0);
  const cash = fAdded - wOut;

  /* notifications in range (client-side, by local day) */
  const inRange = (r: any) => { const dd = localDay(r.created_at ?? r.createdAt); return dd >= from && dd <= to; };
  const camp = (push.data?.items ?? []).filter(inRange);
  const nSent = camp.reduce((s: number, x: any) => s + (Number(x.sent) || 0), 0);
  const nTargets = camp.reduce((s: number, x: any) => s + (Number(x.targets) || 0), 0);
  const nFailed = camp.reduce((s: number, x: any) => s + (Number(x.failed) || 0), 0);
  const inAppCount = (inapp.data?.items ?? []).filter(inRange).length;
  const rate = nTargets ? Math.round((nSent / nTargets) * 100) : null;

  const wdPending = wd.data?.pending_count ?? 0;
  const isToday = from === todayStr() && to === todayStr();
  const loadingC = !c && !ch.error;

  return <div className="col ov">
    {/* header */}
    <div className="ov-head">
      <div>
        <h1>Overview</h1>
        <p className="muted">{label(from, to)} {o?.timezone ? ` · ${o.timezone}` : ''} </p>
      </div>
      <DateBar from={from} to={to} setRange={setRange} />
    </div>
    {ov.error && <ErrorBox msg={ov.error} retry={ov.reload} />}
    {ch.error && <ErrorBox msg={ch.error} retry={ch.reload} />}

    {/* hero P&L + cash flow */}
    <div className="ov-hero">
      <Link to="/bids" className={`ov-hero-card ${bids.data ? (profit ? 'is-profit' : 'is-loss') : ''}`}>
        <div className="ov-hero-top"><span className="ov-hero-badge">{profit ? <TrendingUp size={14} /> : <TrendingDown size={14} />} {profit ? 'PROFIT' : 'LOSS'}</span><span className="muted">{label(from, to)}</span></div>
        <div className="ov-hero-l">Game profit / loss (points)</div>
        <div className="ov-hero-v">{bids.loading && !bids.data ? '…' : bids.data ? `${profit ? '+' : '−'}${fmtN(Math.abs(net))}` : '—'}</div>
        <div className="ov-hero-split">
          <div><small>Users lost (income)</small><b className="pos">{fmtN(lostPts)}</b></div>
          <div><small>Users won (payout)</small><b className="neg">{fmtN(wonPts)}</b></div>
          <div><small>Total staked</small><b>{fmtN(bt?.points)}</b></div>
          <div><small>Bids</small><b>{fmtN(bt?.bids ?? bt?.count)}</b></div>
        </div>
      </Link>
      <Link to="/funds" className={`ov-hero-card ${funds.data || wd.data ? (cash >= 0 ? 'is-profit' : 'is-loss') : ''}`}>
        <div className="ov-hero-top"><span className="ov-hero-badge"><Wallet size={14} /> CASH FLOW</span><span className="muted">{label(from, to)}</span></div>
        <div className="ov-hero-l">Funds added − Withdrawals</div>
        <div className="ov-hero-v">{funds.data || wd.data ? `${cash >= 0 ? '+' : '−'}${inr(Math.abs(cash))}` : '—'}</div>
        <div className="ov-hero-split">
          <div><small>Funds added</small><b className="pos">{inr(fAdded)}</b></div>
          <div><small>Withdrawals</small><b className="neg">{inr(wOut)}</b></div>
          <div><small>Pending withdrawals</small><b>{fmtN(wdPending)}</b></div>
          <div><small>Pending amount</small><b>{inr(wd.data?.pending_amount)}</b></div>
        </div>
      </Link>
    </div>

    {/* money */}
    <Section title="Funds & Withdrawals" icon={Wallet}>
      <Tile to="/funds" icon={ArrowDownLeft} tone="green" label="Funds added" value={inr(fAdded)} sub={`${fmtN(funds.data?.count ?? funds.data?.added_count)} deposits`} spark={funds.data?.daily} loading={funds.loading && !funds.data} hide={!can('funds.read')} />
      <Tile to="/funds" icon={Clock} tone="amber" label="Pending funds" value={fmtN(funds.data?.pending_count)} sub="Waiting for approval" hide={!can('funds.read')} />
      <Tile to="/withdrawals" icon={ArrowUpRight} tone="red" label="Withdrawals" value={inr(wOut)} sub={`${fmtN(wd.data?.count)} requests`} spark={wd.data?.daily} upIsGood={false} loading={wd.loading && !wd.data} hide={!can('withdrawals.read')} />
      <Tile to="/withdrawals" icon={Clock} tone="amber" label="Pending withdrawals" value={fmtN(wdPending)} sub={inr(wd.data?.pending_amount)} hide={!can('withdrawals.read')} />
      <Tile to="/withdrawals" icon={CircleCheck} tone="green" label="Withdrawals approved" value={fmtN(wd.data?.approved_count)} sub={inr(wd.data?.approved_amount)} hide={!can('withdrawals.read')} />
      <Tile to="/withdrawals" icon={CircleX} tone="red" label="Withdrawals rejected" value={fmtN(wd.data?.rejected_count)} sub={inr(wd.data?.rejected_amount)} upIsGood={false} hide={!can('withdrawals.read')} />
    </Section>

    {/* users */}
    <Section title="Users" icon={UsersRound} to="/users">
      <Tile to="/users" icon={UsersRound} tone="blue" label="Total registered users" value={fmtN(o?.total_users)} sub="All time" loading={ov.loading && !o} hide={!can('users.read')} />
      <Tile to="/users" icon={UserPlus} tone="green" label="New users" value={fmtN(newUsers)} sub={label(from, to)} spark={c?.dailyRegistrations} delta={d(newUsers, newUsersP)} loading={loadingC} hide={!can('users.read')} />
      <Tile to="/users" icon={UsersRound} tone="cyan" label="Active users today" value={fmtN(o?.active_users_today)} sub="Played today" loading={ov.loading && !o} hide={!can('users.read')} />
      <Tile to="/users" icon={CircleCheck} tone="violet" label="Total active accounts" value={fmtN(o?.total_active_users)} sub="In good standing" loading={ov.loading && !o} hide={!can('users.read')} />
      <Tile to="/users" icon={CircleX} tone="red" label="Inactive / blocked" value={o ? fmtN(Math.max(0, (o.total_users ?? 0) - (o.total_active_users ?? 0))) : '—'} sub="Not in good standing" upIsGood={false} loading={ov.loading && !o} hide={!can('users.read')} />
      <Tile to="/bank-verification" icon={Landmark} tone="slate" label="Bank / UPI verification" value="Review" sub="Open verification queue" hide={!can('users.read')} />
    </Section>

    {/* predictions */}
    <Section title="Predictions & Market bids" icon={Target} to="/predictions">
      <Tile to="/predictions" icon={Target} tone="blue" label="Predictions placed" value={fmtN(predTotal)} sub={label(from, to)} spark={c?.dailyPredictions?.map((x: any) => ({ value: x.total }))} delta={d(predTotal, predTotalP)} loading={loadingC} hide={!can('predictions.read')} />
      <Tile to="/predictions" icon={CircleCheck} tone="green" label="Won" value={fmtN(predWon)} sub="Successful predictions" spark={c?.dailyPredictions?.map((x: any) => ({ value: x.won }))} loading={loadingC} hide={!can('predictions.read')} />
      <Tile to="/predictions" icon={CircleX} tone="red" label="Lost" value={fmtN(predLost)} sub="Failed predictions" spark={c?.dailyPredictions?.map((x: any) => ({ value: x.lost }))} upIsGood={false} loading={loadingC} hide={!can('predictions.read')} />
      <Tile to="/predictions" icon={Clock} tone="amber" label="Pending predictions" value={fmtN(o?.pending_predictions)} sub="Awaiting result" loading={ov.loading && !o} hide={!can('predictions.read')} />
      <Tile to="/bids" icon={Gavel} tone="violet" label="Market bids" value={fmtN(bt?.bids ?? bt?.count)} sub={`${fmtN(bt?.points)} points staked`} loading={bids.loading && !bids.data} hide={!can('predictions.read')} />
      <Tile to="/bids" icon={TrendingUp} tone={profit ? 'green' : 'red'} label={profit ? 'Net profit' : 'Net loss'} value={bids.data ? `${profit ? '+' : '−'}${fmtN(Math.abs(net))}` : '—'} sub="Users lost − users won" loading={bids.loading && !bids.data} hide={!can('predictions.read')} />
    </Section>

    {/* points */}
    <Section title="Virtual points" icon={Coins} to="/points">
      <Tile to="/points" icon={Coins} tone="green" label="Points issued" value={fmtN(issued)} sub="Bonus, promo, coupons, admin" spark={c?.pointsIssued} delta={d(issued, issuedP)} loading={loadingC} hide={!can('points.read')} />
      <Tile to="/points" icon={Coins} tone="red" label="Points used (stakes)" value={fmtN(used)} sub={label(from, to)} spark={c?.pointsUsed} delta={d(used, usedP)} upIsGood={false} loading={loadingC} hide={!can('points.read')} />
      <Tile to="/points" icon={Coins} tone="amber" label="Points awarded today" value={fmtN(o?.points_awarded_today)} sub="Game winnings" loading={ov.loading && !o} hide={!can('points.read')} />
      <Tile to="/points" icon={Coins} tone="cyan" label="In circulation" value={fmtN(pts.data?.points_in_circulation)} sub={`${fmtN(pts.data?.ledger_entries)} ledger entries`} loading={pts.loading && !pts.data} hide={!can('points.read')} />
    </Section>

    {/* notifications */}
    <Section title="Notifications" icon={Bell} to="/push">
      <Tile to="/push" icon={Send} tone="blue" label="Push sent" value={fmtN(nTargets)} sub={`${fmtN(camp.length)} campaigns`} loading={push.loading && !push.data} hide={!can('notifications.write')} />
      <Tile to="/push" icon={CircleCheck} tone="green" label="Push delivered" value={fmtN(nSent)} sub={rate === null ? 'No sends in range' : `${rate}% delivery rate`} loading={push.loading && !push.data} hide={!can('notifications.write')} />
      <Tile to="/push" icon={CircleX} tone="red" label="Push failed" value={fmtN(nFailed)} sub="Invalid / unreachable phones" upIsGood={false} loading={push.loading && !push.data} hide={!can('notifications.write')} />
      <Tile to="/push" icon={Smartphone} tone="cyan" label="Phones reachable" value={fmtN(pstat.data?.devices?.active)} sub={`${fmtN(pstat.data?.devices?.android)} Android · ${fmtN(pstat.data?.devices?.ios)} iPhone`} loading={pstat.loading && !pstat.data} hide={!can('notifications.write')} />
      <Tile to="/notifications" icon={BellRing} tone="violet" label="In-app notifications" value={fmtN(inAppCount)} sub={label(from, to)} loading={inapp.loading && !inapp.data} hide={!can('notifications.write')} />
    </Section>

    {/* platform */}
    <Section title="Platform" icon={LayoutGrid}>
      <Tile to="/tickets" icon={Headset} tone={o?.open_tickets ? 'amber' : 'green'} label="Open support tickets" value={fmtN(o?.open_tickets)} sub="Need a reply" loading={ov.loading && !o} hide={!can('tickets.read')} />
      <Tile to="/games" icon={Gamepad2} tone="violet" label="Games" value={fmtN(games.data?.total ?? games.data?.items?.length)} sub="Manage games & rounds" loading={games.loading && !games.data} hide={!can('games.read')} />
      <Tile to="/markets" icon={LayoutGrid} tone="pink" label="Markets" value={fmtN(markets.data?.items?.length)} sub="Open / close timings" loading={markets.loading && !markets.data} hide={!can('markets.read')} />
      <Tile to="/subscriptions" icon={CreditCard} tone="blue" label="Subscriptions & payments" value="Open" sub="Plans & payment history" />
      <Tile to="/reports" icon={ChartPie} tone="cyan" label="Reports & analytics" value="Open" sub="Export CSV / Excel / PDF" hide={!can('reports.read')} />
      <Tile to="/logs" icon={ClipboardList} tone="slate" label="Activity logs" value="Open" sub="Admin audit trail" hide={!can('logs.read')} />
      <Tile to="/system-health" icon={HeartPulse} tone="green" label="System health" value="Check" sub="API & database status" hide={!can('settings.read')} />
    </Section>

    {/* live hourly today */}
    <div className="grid g2">
      <HourCard title="Today's user activity" sub="Distinct users per hour" d={today.data?.userActivity} color="var(--c2)" loading={today.loading} error={today.error} to="/users" />
      <HourCard title="Today's new registrations" sub="New accounts per hour" d={today.data?.newRegistrations} color="var(--c3)" loading={today.loading} error={today.error} to="/users" />
    </div>

    {/* charts */}
    <div className="grid g2">
      <Chart title="Predictions — won vs lost" data={c?.dailyPredictions}>
        <LineChart data={c?.dailyPredictions}>{grid}<XAxis dataKey="date" tickFormatter={short} tick={axis} /><YAxis allowDecimals={false} tick={axis} /><Tooltip {...tip} /><Legend />
          <Line dataKey="total" name="Total" stroke="var(--c2)" strokeWidth={2} dot={false} /><Line dataKey="won" name="Won" stroke="var(--c3)" strokeWidth={2} dot={false} /><Line dataKey="lost" name="Lost" stroke="var(--c5)" strokeWidth={2} dot={false} /></LineChart></Chart>
      <Chart title="Points — issued vs used" data={c?.pointsIssued}>
        <AreaChart data={(c?.pointsIssued ?? []).map((x: any, i: number) => ({ date: x.date, issued: x.value, used: c?.pointsUsed?.[i]?.value ?? 0 }))}>{grid}<XAxis dataKey="date" tickFormatter={short} tick={axis} /><YAxis tick={axis} /><Tooltip {...tip} /><Legend />
          <Area dataKey="issued" name="Issued" stroke="var(--c3)" fill="var(--c3)" fillOpacity={0.16} /><Area dataKey="used" name="Used" stroke="var(--c5)" fill="var(--c5)" fillOpacity={0.16} /></AreaChart></Chart>
      {(funds.data?.daily || wd.data?.daily) && <Chart title="Money flow — funds in vs withdrawals out" data={funds.data?.daily ?? wd.data?.daily}>
        <AreaChart data={(funds.data?.daily ?? wd.data?.daily ?? []).map((x: any, i: number) => ({ date: x.date, funds: funds.data?.daily?.[i]?.value ?? 0, withdrawals: wd.data?.daily?.[i]?.value ?? 0 }))}>{grid}<XAxis dataKey="date" tickFormatter={short} tick={axis} /><YAxis tick={axis} /><Tooltip {...tip} /><Legend />
          <Area dataKey="funds" name="Funds added" stroke="var(--c3)" fill="var(--c3)" fillOpacity={0.16} /><Area dataKey="withdrawals" name="Withdrawals" stroke="var(--c5)" fill="var(--c5)" fillOpacity={0.16} /></AreaChart></Chart>}
      <Chart title="Daily registrations" data={c?.dailyRegistrations} empty={c && sum(c.dailyRegistrations) === 0}>
        <BarChart data={c?.dailyRegistrations}>{grid}<XAxis dataKey="date" tickFormatter={short} tick={axis} /><YAxis allowDecimals={false} tick={axis} /><Tooltip {...tip} /><Bar dataKey="value" name="Registrations" fill="var(--c2)" radius={[4, 4, 0, 0]} /></BarChart></Chart>
      <Chart title="User growth (cumulative)" data={c?.userGrowth}>
        <AreaChart data={c?.userGrowth}>{grid}<XAxis dataKey="date" tickFormatter={short} tick={axis} /><YAxis allowDecimals={false} tick={axis} /><Tooltip {...tip} /><Area dataKey="value" name="Users" stroke="var(--c6)" fill="var(--c6)" fillOpacity={0.16} /></AreaChart></Chart>
      <Chart title="Game activity" data={c?.gameActivity} empty={c && c.gameActivity.length === 0}>
        <BarChart data={c?.gameActivity} layout="vertical">{grid}<XAxis type="number" allowDecimals={false} tick={axis} /><YAxis type="category" dataKey="name" width={110} tick={axis} /><Tooltip {...tip} /><Legend />
          <Bar dataKey="predictions" name="Predictions" fill="var(--c2)" radius={[0, 4, 4, 0]} /><Bar dataKey="players" name="Players" fill="var(--c4)" radius={[0, 4, 4, 0]} /></BarChart></Chart>
      <Chart title="Weekly active users" data={c?.weeklyActiveUsers}>
        <BarChart data={c?.weeklyActiveUsers}>{grid}<XAxis dataKey="week_start" tickFormatter={short} tick={axis} /><YAxis allowDecimals={false} tick={axis} /><Tooltip {...tip} /><Bar dataKey="value" name="Active users" fill="var(--c6)" radius={[4, 4, 0, 0]} /></BarChart></Chart>
      <Chart title="Monthly active users" data={c?.monthlyActiveUsers}>
        <BarChart data={c?.monthlyActiveUsers}>{grid}<XAxis dataKey="month_start" tickFormatter={(x) => x?.slice(0, 7)} tick={axis} /><YAxis allowDecimals={false} tick={axis} /><Tooltip {...tip} /><Bar dataKey="value" name="Active users" fill="var(--c4)" radius={[4, 4, 0, 0]} /></BarChart></Chart>
    </div>
    {!isToday && <p className="muted" style={{ fontSize: 12, margin: 0 }}>Note: “Active users today”, “Pending”, “Open tickets”, “Total” and “Points awarded today” are live snapshots and do not change with the date picker.</p>}
  </div>;
}

function Chart({ title, data, children, empty }: { title: string; data: any[] | undefined; children: ReactNode; empty?: boolean }) {
  return <Card title={title}>{!data ? <Spinner /> : empty ? <div className="empty">No data in this range</div> : <div className="chart"><ResponsiveContainer width="100%" height="100%">{children as any}</ResponsiveContainer></div>}</Card>;
}

function HourCard({ title, sub, d, color, loading, error, to }: { title: string; sub: string; d: any; color: string; loading: boolean; error: string | null; to: string }) {
  if (error) return <ErrorBox msg={error} />;
  return <Link to={to} className="card ov-hour">
    <div className="muted">{title} <span className="ov-live"><i /> live</span></div>
    <div className="stat-v">{loading && !d ? '…' : fmtN(d?.total)}</div>
    <div className="stat-s">{sub}</div>
    <div style={{ height: 120, marginTop: 8 }}><ResponsiveContainer width="100%" height="100%"><BarChart data={d?.byHour ?? []}><XAxis dataKey="hour" tick={axis} tickFormatter={(h) => `${h}h`} interval={2} /><Tooltip {...tip} labelFormatter={(h) => `${h}:00`} /><Bar dataKey="value" name="Users" fill={color} radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></div>
  </Link>;
}
