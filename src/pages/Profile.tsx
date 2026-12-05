import { FormEvent, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, Card, Field, Table, fmtDT, useAction, useApi } from '../ui';

function PasswordForm({ onDone }: { onDone?: () => void }) {
  const [cur, setCur] = useState(''); const [nw, setNw] = useState(''); const [nw2, setNw2] = useState(''); const { run, busy } = useAction();
  const bad = nw.length < 10 || !/[A-Za-z]/.test(nw) || !/\d/.test(nw) || nw !== nw2;
  const submit = (e: FormEvent) => { e.preventDefault(); run(() => api.post('/auth/change-password', { currentPassword: cur, newPassword: nw }), 'Password changed').then((ok) => { if (ok) { setCur(''); setNw(''); setNw2(''); onDone?.(); } }); };
  return <form onSubmit={submit}><Field label="Current password"><input type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} required /></Field>
    <Field label="New password" hint="At least 10 characters, with letters and numbers"><input type="password" autoComplete="new-password" value={nw} onChange={(e) => setNw(e.target.value)} required /></Field>
    <Field label="Confirm new password"><input type="password" autoComplete="new-password" value={nw2} onChange={(e) => setNw2(e.target.value)} required /></Field>
    <button className="btn primary" disabled={busy || bad || !cur}>Change password</button></form>;
}
export function ForcePasswordChange() {
  const { reloadMe, signOut } = useAuth();
  return <div className="center-screen"><div className="card login"><div className="logo">P</div><h2>Set a new password</h2><p className="muted">Your account was created with a temporary password. Choose your own to continue.</p>
    <PasswordForm onDone={reloadMe} /><button className="btn" style={{ marginTop: 10, width: '100%' }} onClick={signOut}>Sign out</button></div></div>;
}
export default function Profile() {
  const { me, reloadMe, signOut } = useAuth(); const [name, setName] = useState(me?.name ?? ''); const { run, busy } = useAction(); const hist = useApi('/auth/login-history');
  return <div className="col"><div className="page-h"><div><h1>Profile settings</h1><p>{me?.email} · <Badge v={me?.role.replace('_', ' ')} /></p></div></div>
    <div className="grid g2">
      <Card title="Profile"><Field label="Display name"><input value={name} onChange={(e) => setName(e.target.value)} /></Field><Field label="Email"><input value={me?.email} disabled /></Field>
        <button className="btn primary" disabled={busy || name.trim().length < 2 || name === me?.name} onClick={() => run(() => api.patch('/auth/me', { name: name.trim() }), 'Profile updated').then(reloadMe)}>Save</button></Card>
      <Card title="Change password"><PasswordForm /></Card></div>
    <Card title="Sessions" actions={<button className="btn sm" onClick={() => run(async () => { await api.post('/auth/logout-all'); await signOut(); })}>Sign out of all devices</button>}>
      <Table rows={hist.data?.items} loading={hist.loading} cols={[{ key: 'created_at', label: 'Recent sign-ins', render: (r) => fmtDT(r.created_at) }, { key: 'success', label: 'Result', render: (r) => <Badge v={r.success ? 'ok' : r.failure_reason ?? 'failed'} /> }, { key: 'ip', label: 'IP' }, { key: 'user_agent', label: 'Browser', render: (r) => r.user_agent?.slice(0, 60) }]} /></Card></div>;
}
