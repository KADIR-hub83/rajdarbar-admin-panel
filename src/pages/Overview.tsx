import { useEffect, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, ErrorBox, Segmented, Spinner, Stat, fmtN, todayStr, useApi } from '../ui';

type R = 'today' | 'yesterday' | '7d' | '30d' | 'custom';
const axis = { fontSize: 11, fill: 'var(--muted)' };
const tip = { contentStyle: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, color: 'var(--text)' } };
const short = (d: string) => d?.slice(5);

function Chart({ title, data, children, empty }: { title: string; data: any[] | undefined; children: React.ReactNode; empty?: boolean }) {
  return <Card title={title}>{!data ? <Spinner /> : empty ? <div className="empty">No data in this range</div> : <div className="chart"><ResponsiveContainer width="100%" height="100%">{children as any}</ResponsiveContainer></div>}</Card>;
}
const grid = <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />;

export default function Overview() {
  const [range, setRange] = useState<R>('7d');
  const [from, setFrom] = useState(todayStr(-6)); const [to, setTo] = useState(todayStr());
  const params = range === 'custom' ? { range, from, to } : { range };
  const ov = useApi('/analytics/overview', {}, { live: true });
  const today = useApi('/analytics/today', {}, { live: true });
  const ch = useApi('/analytics/charts', params, { live: true });
  const o = ov.data, c = ch.data;
  const sum = (a?: any[]) => (a ?? []).reduce((s, x) => s + (x.value ?? 0), 0);

  return <div className="col">
    <div className="page-h"><div><h1>Overview</h1><p>Live figures calculated from the database{o && ` · ${o.timezone}`}</p></div></div>
    {ov.error && <ErrorBox msg={ov.error} retry={ov.reload} />}
    <div className="grid gstat">
      <Stat label="Total registered users" value={fmtN(o?.total_users)} />
      <Stat label="New users today" value={fmtN(o?.new_users_today)} />
      <Stat label="Active users today" value={fmtN(o?.active_users_today)} />
      <Stat label="Total active users" value={fmtN(o?.total_active_users)} sub="Accounts in good standing" />
      <Stat label="Platform activity today" value={fmtN(o?.activity_today)} sub="Predictions placed" />
      <Stat label="Points issued today" value={fmtN(o?.points_issued_today)} sub="Bonus, promo, coupons, admin" />
      <Stat label="Points used today" value={fmtN(o?.points_used_today)} sub="Stakes" />
      <Stat label="Points awarded today" value={fmtN(o?.points_awarded_today)} sub="Game winnings" />
      <Stat label="Total predictions" value={fmtN(o?.total_predictions)} sub={`${fmtN(o?.pending_predictions)} pending`} />
      <Stat label="Successful predictions" value={fmtN(o?.successful_predictions)} tone="good" />
      <Stat label="Failed predictions" value={fmtN(o?.failed_predictions)} />
      <Stat label="Open support tickets" value={fmtN(o?.open_tickets)} />
    </div>

    <Slider data={today.data} loading={today.loading} error={today.error} />

    <Card><div className="toolbar" style={{ margin: 0 }}>
      <Segmented<R> value={range} onChange={setRange} options={[{ v: 'today', l: 'Today' }, { v: 'yesterday', l: 'Yesterday' }, { v: '7d', l: 'Last 7 days' }, { v: '30d', l: 'Last 30 days' }, { v: 'custom', l: 'Custom' }]} />
      {range === 'custom' && <><input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /><span className="muted">to</span><input type="date" value={to} min={from} max={todayStr()} onChange={(e) => setTo(e.target.value)} /></>}
      {c && <span className="muted">{c.range.from} → {c.range.to}</span>}
    </div></Card>
    {ch.error && <ErrorBox msg={ch.error} retry={ch.reload} />}

    <div className="grid g2">
      <Chart title="Daily user registrations" data={c?.dailyRegistrations} empty={c && sum(c.dailyRegistrations) === 0}>
        <BarChart data={c?.dailyRegistrations}>{grid}<XAxis dataKey="date" tickFormatter={short} tick={axis} /><YAxis allowDecimals={false} tick={axis} /><Tooltip {...tip} /><Bar dataKey="value" name="Registrations" fill="var(--c2)" radius={[4, 4, 0, 0]} /></BarChart></Chart>
      <Chart title="User growth (cumulative)" data={c?.userGrowth}>
        <AreaChart data={c?.userGrowth}>{grid}<XAxis dataKey="date" tickFormatter={short} tick={axis} /><YAxis allowDecimals={false} tick={axis} /><Tooltip {...tip} /><Area dataKey="value" name="Users" stroke="var(--c3)" fill="var(--c3)" fillOpacity={0.15} /></AreaChart></Chart>
      <Chart title="Weekly active users" data={c?.weeklyActiveUsers}>
        <BarChart data={c?.weeklyActiveUsers}>{grid}<XAxis dataKey="week_start" tickFormatter={short} tick={axis} /><YAxis allowDecimals={false} tick={axis} /><Tooltip {...tip} /><Bar dataKey="value" name="Active users" fill="var(--c6)" radius={[4, 4, 0, 0]} /></BarChart></Chart>
      <Chart title="Monthly active users" data={c?.monthlyActiveUsers}>
        <BarChart data={c?.monthlyActiveUsers}>{grid}<XAxis dataKey="month_start" tickFormatter={(d) => d?.slice(0, 7)} tick={axis} /><YAxis allowDecimals={false} tick={axis} /><Tooltip {...tip} /><Bar dataKey="value" name="Active users" fill="var(--c4)" radius={[4, 4, 0, 0]} /></BarChart></Chart>
      <Chart title="Daily predictions" data={c?.dailyPredictions}>
        <LineChart data={c?.dailyPredictions}>{grid}<XAxis dataKey="date" tickFormatter={short} tick={axis} /><YAxis allowDecimals={false} tick={axis} /><Tooltip {...tip} /><Legend />
          <Line dataKey="total" name="Total" stroke="var(--c1)" strokeWidth={2} dot={false} /><Line dataKey="won" name="Won" stroke="var(--c3)" dot={false} /><Line dataKey="lost" name="Lost" stroke="var(--c5)" dot={false} /></LineChart></Chart>
      <Chart title="Game activity" data={c?.gameActivity} empty={c && c.gameActivity.length === 0}>
        <BarChart data={c?.gameActivity} layout="vertical">{grid}<XAxis type="number" allowDecimals={false} tick={axis} /><YAxis type="category" dataKey="name" width={110} tick={axis} /><Tooltip {...tip} /><Legend />
          <Bar dataKey="predictions" name="Predictions" fill="var(--c2)" radius={[0, 4, 4, 0]} /><Bar dataKey="players" name="Players" fill="var(--c4)" radius={[0, 4, 4, 0]} /></BarChart></Chart>
      <Chart title="Virtual points issued" data={c?.pointsIssued}>
        <AreaChart data={c?.pointsIssued}>{grid}<XAxis dataKey="date" tickFormatter={short} tick={axis} /><YAxis allowDecimals={false} tick={axis} /><Tooltip {...tip} /><Area dataKey="value" name="Points issued" stroke="var(--c3)" fill="var(--c3)" fillOpacity={0.15} /></AreaChart></Chart>
      <Chart title="Virtual points used" data={c?.pointsUsed}>
        <AreaChart data={c?.pointsUsed}>{grid}<XAxis dataKey="date" tickFormatter={short} tick={axis} /><YAxis allowDecimals={false} tick={axis} /><Tooltip {...tip} /><Area dataKey="value" name="Points used" stroke="var(--c5)" fill="var(--c5)" fillOpacity={0.15} /></AreaChart></Chart>
    </div>
  </div>;
}

/** Two automatically sliding cards: today's user activity and today's new registrations (hourly). */
function Slider({ data, loading, error }: { data: any; loading: boolean; error: string | null }) {
  const [i, setI] = useState(0); const [paused, setPaused] = useState(false);
  useEffect(() => { if (paused) return; const t = setInterval(() => setI((x) => (x + 1) % 2), 5000); return () => clearInterval(t); }, [paused]);
  if (error) return <ErrorBox msg={error} />;
  const slides = [
    { title: "Today's user activity", sub: 'Distinct users active per hour', d: data?.userActivity, color: 'var(--c2)' },
    { title: "Today's new registrations", sub: 'New accounts per hour', d: data?.newRegistrations, color: 'var(--c3)' },
  ];
  return <div onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
    <div className="slider card" style={{ padding: 0 }}><div className="slides" style={{ transform: `translateX(-${i * 100}%)` }}>
      {slides.map((s) => <div className="slide" key={s.title} style={{ padding: 16 }}>
        <div className="row between"><div><div className="muted">{s.title}</div><div className="stat-v">{loading && !data ? '…' : fmtN(s.d?.total)}</div><div className="stat-s">{s.sub}</div></div></div>
        <div style={{ height: 130, marginTop: 8 }}><ResponsiveContainer width="100%" height="100%"><BarChart data={s.d?.byHour ?? []}><XAxis dataKey="hour" tick={axis} tickFormatter={(h) => `${h}h`} interval={2} /><Tooltip {...tip} labelFormatter={(h) => `${h}:00`} /><Bar dataKey="value" name="Users" fill={s.color} radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></div>
      </div>)}</div></div>
    <div className="dots">{slides.map((_, k) => <button key={k} className={k === i ? 'on' : ''} aria-label={`Slide ${k + 1}`} onClick={() => setI(k)} />)}</div></div>;
}
