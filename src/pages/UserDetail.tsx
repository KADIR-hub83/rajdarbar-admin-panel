import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { Avatar, Badge, Card, Col, ErrorBox, Field, Modal, Pager, ReasonModal, Spinner, Stat, Table, fmtD, fmtDT, fmtDur, fmtN, useAction, useApi, usePaged, useToast } from '../ui';

type Dlg = null | 'edit' | 'suspend' | 'reactivate' | 'block' | 'unblock' | 'delete' | 'reset' | 'award' | 'deduct' | 'history';
const TABS = ['Profile', 'Activity', 'Predictions', 'Points'] as const;

export default function UserDetail() {
  const { id } = useParams(); const nav = useNavigate(); const toast = useToast(); const { can } = useAuth();
  const { data, loading, error, reload } = useApi(`/users/${id}`, {}, { live: true });
  const [tab, setTab] = useState<(typeof TABS)[number]>('Profile');
  const [dlg, setDlg] = useState<Dlg>(null);
  if (loading && !data) return <Spinner />;
  if (error || !data) return <ErrorBox msg={error ?? 'Not found'} retry={reload} />;
const {
  user: u,
  points: p,
  usage,
  bank_verification: bankVerification,
} = data;

const act = (a: string, label: string) => async (reason: string) => { try { await api.post(`/users/${id}/status`, { action: a, reason }); toast(label); reload(); return true; } catch (e: any) { toast(e.message, 'err'); return false; } };
  const done = () => { setDlg(null); reload(); };
  const deleted = u.status === 'deleted';

  return <div className="col">
    <div className="page-h"><div className="row gap"><button className="btn sm" onClick={() => nav('/users')}>← Users</button>
      <Avatar name={u.username} url={u.avatar_url} size={44} /><div><h1>{u.username}</h1><p>User #{u.id} · <Badge v={u.status} /></p></div></div></div>

    {!deleted && <Card title="Admin actions"><div className="row gap wrap">
      {can('users.write') && <button className="btn" onClick={() => setDlg('edit')}>Edit user</button>}
      {can('users.status') && u.status === 'active' && <button className="btn" onClick={() => setDlg('suspend')}>Suspend</button>}
      {can('users.status') && u.status === 'suspended' && <button className="btn" onClick={() => setDlg('reactivate')}>Reactivate</button>}
      {can('users.status') && ['active', 'suspended'].includes(u.status) && <button className="btn" onClick={() => setDlg('block')}>Block</button>}
      {can('users.status') && u.status === 'blocked' && <button className="btn" onClick={() => setDlg('unblock')}>Unblock</button>}
      {can('users.write') && <button className="btn" onClick={() => setDlg('reset')}>Reset password</button>}
      {can('points.adjust') && <><button className="btn" onClick={() => setDlg('award')}>Award points</button><button className="btn" onClick={() => setDlg('deduct')}>Deduct points</button></>}
      <button className="btn" onClick={() => setDlg('history')}>View activity history</button>
      {can('users.delete') && <button className="btn danger" onClick={() => setDlg('delete')}>Delete user</button>}
    </div>{u.status_reason && <p className="muted" style={{ marginBottom: 0 }}>Last status reason: {u.status_reason}</p>}</Card>}

    <div className="tabs">{TABS.map((t) => <button key={t} className={t === tab ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>

    {tab === 'Profile' && <div className="grid g2">
      <Card title="Personal information"><dl className="kv">
        <dt>User ID</dt><dd>{u.id}</dd><dt>Full name</dt><dd>{u.full_name ?? '—'}</dd><dt>Username</dt><dd>{u.username}</dd>
        <dt>Mobile</dt><dd>{u.mobile ?? '—'} {u.mobile && <Badge v={u.mobile_verified_at ? 'verified' : 'unverified'} />}</dd>
        <dt>Email</dt><dd>{u.email ?? '—'} {u.email && <Badge v={u.email_verified_at ? 'verified' : 'unverified'} />}</dd>
        <dt>Account created</dt><dd>{fmtD(u.created_at)} · {new Date(u.created_at).toLocaleTimeString()}</dd>
        <dt>Last login</dt><dd>{u.last_login_at ? `${fmtD(u.last_login_at)} · ${new Date(u.last_login_at).toLocaleTimeString()}` : '—'}</dd>
        <dt>Last active</dt><dd>{fmtDT(u.last_active_at)}</dd><dt>Status</dt><dd><Badge v={u.status} /></dd></dl></Card>
      <Card title="Virtual points"><div className="grid g2">
        <Stat label="Current balance" value={fmtN(p.balance)} /><Stat label="Total received" value={fmtN(p.received)} />
        <Stat label="Total used" value={fmtN(p.used)} /><Stat label="Total awarded (wins)" value={fmtN(p.awarded)} /></div>
        <p className="muted" style={{ marginBottom: 0 }}>{p.byKind.map((k: any) => `${k.kind.replace('_', ' ')}: ${fmtN(k.total)}`).join(' · ') || 'No point movements yet'}</p>
        </Card>
        <Card title="Bank / UPI verification">
  <div className="col">
    <div className="row gap">
      <Badge
        v={
          bankVerification?.verified
            ? 'verified'
            : 'not verified'
        }
      />
    </div>

    {!bankVerification?.requests?.length ? (
      <p className="muted">
        No bank or UPI verification request submitted.
      </p>
    ) : (
      <Table
        rows={bankVerification.requests}
        cols={[
          {
            key: 'method',
            label: 'Method',
            render: (r) =>
              r.method === 'upi' ? 'UPI' : 'Bank account',
          },
          {
            key: 'status',
            label: 'Status',
            render: (r) => <Badge v={r.status} />,
          },
          {
            key: 'created_at',
            label: 'Requested',
            render: (r) => fmtDT(r.created_at),
          },
          {
            key: 'consent_at',
            label: 'Consent',
            render: (r) => fmtDT(r.consent_at),
          },
        ]}
      />
    )}

    <p className="muted">
      Provider verification is not enabled. Admin cannot manually
      mark this request as verified.
    </p>
  </div>
</Card>
    </div>}

    {tab === 'Activity' && <div className="col">
      <div className="grid g3"><Stat label="Total app usage" value={fmtDur(usage.totalSeconds)} /><Stat label="Days active" value={fmtN(usage.daysActive)} /><Stat label="Active sessions" value={fmtN(data.sessions.filter((s: any) => s.active).length)} /></div>
      <Card title="Login history"><Table rows={data.logins} cols={[
        { key: 'created_at', label: 'When', render: (r) => fmtDT(r.created_at) }, { key: 'success', label: 'Result', render: (r) => <Badge v={r.success ? 'ok' : r.failure_reason ?? 'failed'} /> },
        { key: 'ip', label: 'IP' }, { key: 'device_info', label: 'Device', render: (r) => r.device_info ?? r.user_agent?.slice(0, 40) ?? '—' },
        { key: 'approx_location', label: 'Approx. location', render: (r) => (data.locationConsent ? r.approx_location ?? '—' : 'No consent') }]} /></Card>
      <Card title="Session history & devices"><Table rows={data.sessions} cols={[
        { key: 'created_at', label: 'Started', render: (r) => fmtDT(r.created_at) }, { key: 'last_seen_at', label: 'Last seen', render: (r) => fmtDT(r.last_seen_at) },
        { key: 'usage_seconds', label: 'Time in app', render: (r) => fmtDur(r.usage_seconds) }, { key: 'device_info', label: 'Device', render: (r) => r.device_info ?? r.user_agent?.slice(0, 40) ?? '—' },
        { key: 'ip', label: 'IP' }, { key: 'active', label: 'State', render: (r) => <Badge v={r.active ? 'active' : 'ended'} /> }]} /></Card>
      <Card title="Game activity"><Table rows={data.gameActivity} cols={[{ key: 'name', label: 'Game' }, { key: 'predictions', label: 'Predictions', align: 'right' },
        { key: 'points_staked', label: 'Points staked', align: 'right', render: (r) => fmtN(r.points_staked) }, { key: 'last_played', label: 'Last played', render: (r) => fmtDT(r.last_played) }]} empty="This user has not played yet" /></Card>
    </div>}

    {tab === 'Predictions' && <UserPredictions id={id!} />}
    {tab === 'Points' && <UserLedger id={id!} />}

    {dlg === 'edit' && <EditUser u={u} onClose={() => setDlg(null)} onDone={done} />}
    {dlg === 'suspend' && <ReasonModal title="Suspend user" intro="The user is signed out and cannot log in until reactivated." submitLabel="Suspend" onSubmit={act('suspend', 'User suspended')} onClose={() => setDlg(null)} />}
    {dlg === 'reactivate' && <ReasonModal title="Reactivate user" submitLabel="Reactivate" onSubmit={act('reactivate', 'User reactivated')} onClose={() => setDlg(null)} />}
    {dlg === 'block' && <ReasonModal danger title="Block user" intro="Blocked users are signed out and cannot log in." submitLabel="Block" onSubmit={act('block', 'User blocked')} onClose={() => setDlg(null)} />}
    {dlg === 'unblock' && <ReasonModal title="Unblock user" submitLabel="Unblock" onSubmit={act('unblock', 'User unblocked')} onClose={() => setDlg(null)} />}
    {dlg === 'delete' && <ReasonModal danger title="Delete user" intro="Personal data is erased and the account is closed. The points ledger is kept for audit. This cannot be undone." submitLabel="Delete permanently"
      onSubmit={async (reason) => { try { await api.del(`/users/${id}`, { reason }); toast('User deleted'); reload(); return true; } catch (e: any) { toast(e.message, 'err'); return false; } }} onClose={() => setDlg(null)} />}
    {dlg === 'reset' && <ResetPw id={id!} onClose={() => setDlg(null)} />}
    {(dlg === 'award' || dlg === 'deduct') && <Adjust id={id!} type={dlg} balance={p.balance} onClose={() => setDlg(null)} onDone={done} />}
    {dlg === 'history' && <History id={id!} onClose={() => setDlg(null)} />}
  </div>;
}

function EditUser({ u, onClose, onDone }: any) {
  const [v, setV] = useState({ fullName: u.full_name ?? '', username: u.username, email: u.email ?? '', mobile: u.mobile ?? '' });
  const [reason, setReason] = useState(''); const { run, busy } = useAction();
  const save = () => run(async () => {
    const body: any = { reason };
    if (v.fullName !== (u.full_name ?? '')) body.fullName = v.fullName || null;
    if (v.username !== u.username) body.username = v.username;
    if (v.email !== (u.email ?? '')) body.email = v.email || null;
    if (v.mobile !== (u.mobile ?? '')) body.mobile = v.mobile || null;
    await api.patch(`/users/${u.id}`, body);
  }, 'User updated').then((ok) => ok && onDone());
  return <Modal title="Edit user" onClose={onClose}>
    <Field label="Full name"><input value={v.fullName} onChange={(e) => setV({ ...v, fullName: e.target.value })} /></Field>
    <Field label="Username"><input value={v.username} onChange={(e) => setV({ ...v, username: e.target.value })} /></Field>
    <Field label="Email" hint="Changing it clears the verified flag"><input type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} /></Field>
    <Field label="Mobile (international format)" hint="e.g. +919876543210"><input value={v.mobile} onChange={(e) => setV({ ...v, mobile: e.target.value })} /></Field>
    <Field label="Reason (recorded in the audit log)"><textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
    <div className="row end gap"><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || reason.trim().length < 3} onClick={save}>Save changes</button></div></Modal>;
}
function ResetPw({ id, onClose }: { id: string; onClose: () => void }) {
  const { run, busy } = useAction();
  return <Modal title="Reset password" onClose={onClose}>
    <p>A one-time reset code is sent to the user’s own verified email or mobile number, and all their sessions are signed out. Administrators never see or set passwords.</p>
    <div className="row end gap"><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy} onClick={() => run(() => api.post(`/users/${id}/reset-password`), 'Reset code sent to the user').then((ok) => ok && onClose())}>Send reset code</button></div></Modal>;
}
function Adjust({ id, type, balance, onClose, onDone }: any) {
  const [amount, setAmount] = useState(''); const n = Number(amount);
  return <ReasonModal title={type === 'award' ? 'Award virtual points' : 'Deduct virtual points'} submitLabel={type === 'award' ? 'Award points' : 'Deduct points'} danger={type === 'deduct'} onClose={onClose}
    intro={`Current balance: ${fmtN(balance)}. Virtual points have no cash value. The change is written to the permanent ledger.`}
    onSubmit={async (reason) => { if (!Number.isInteger(n) || n < 1) return false; try { await api.post(`/users/${id}/points`, { type, amount: n, reason }); onDone(); return true; } catch (e: any) { alert(e.message); return false; } }}>
    <Field label="Amount"><input type="number" min={1} step={1} value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus /></Field></ReasonModal>;
}
function History({ id, onClose }: { id: string; onClose: () => void }) {
  const { f, setPage } = usePaged({ pageSize: 15 }); const { data, loading } = useApi(`/users/${id}/activity`, f);
  return <Modal title="Activity history" onClose={onClose} wide><Table loading={loading} rows={data?.items} cols={[{ key: 'created_at', label: 'When', render: (r) => fmtDT(r.created_at) }, { key: 'kind', label: 'Type', render: (r) => <Badge v={r.kind} /> }, { key: 'summary', label: 'Details' }]} /><Pager data={data} onPage={setPage} /></Modal>;
}
function UserPredictions({ id }: { id: string }) {
  const { f, setPage } = usePaged(); const { data, loading } = useApi(`/users/${id}/predictions`, f);
  const cols: Col[] = [{ key: 'prediction_code', label: 'Prediction ID' }, { key: 'created_at', label: 'Date', render: (r) => fmtDT(r.created_at) }, { key: 'game_name', label: 'Game' }, { key: 'type', label: 'Type' }, { key: 'choice', label: 'Choice' },
    { key: 'points_staked', label: 'Used', align: 'right' }, { key: 'outcome', label: 'Result', render: (r) => <Badge v={r.outcome ?? r.status} /> }, { key: 'points_awarded', label: 'Earned', align: 'right', render: (r) => fmtN(r.points_awarded ?? 0) }];
  return <Card title="Prediction history"><Table cols={cols} rows={data?.items} loading={loading} /><Pager data={data} onPage={setPage} /></Card>;
}
function UserLedger({ id }: { id: string }) {
  const { f, setPage } = usePaged(); const { data, loading } = useApi(`/users/${id}/ledger`, f, { live: true });
  return <Card title="Points transaction history"><Table loading={loading} rows={data?.items} cols={[{ key: 'created_at', label: 'Date', render: (r) => fmtDT(r.created_at) }, { key: 'kind', label: 'Type', render: (r) => <Badge v={r.kind.replace('_', ' ')} /> },
    { key: 'amount', label: 'Amount', align: 'right', render: (r) => <b style={{ color: r.amount > 0 ? 'var(--good)' : 'var(--bad)' }}>{r.amount > 0 ? '+' : ''}{fmtN(r.amount)}</b> }, { key: 'balance_after', label: 'Balance after', align: 'right', render: (r) => fmtN(r.balance_after) },
    { key: 'reason', label: 'Reason' }, { key: 'admin_name', label: 'By admin' }]} /><Pager data={data} onPage={setPage} /></Card>;
}
