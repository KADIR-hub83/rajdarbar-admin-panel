import { FormEvent, useState } from 'react';
import { useAuth } from '../auth';
import { Field } from '../ui';

export default function Login() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState(''); const [pw, setPw] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await signIn(email.trim(), pw); } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  return <div className="center-screen"><form className="card login" onSubmit={submit}>
    <div className="logo">P</div><h2>Admin sign in</h2><p className="muted">Use the administrator account created with <code>npm run admin:create</code>.</p>
    <Field label="Email"><input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></Field>
    <Field label="Password"><input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required /></Field>
    {err && <div className="errbox" style={{ marginBottom: 12 }}>{err}</div>}
    <button className="btn primary" style={{ width: '100%' }} disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
  </form></div>;
}
