import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Card, ErrorBox, Field, Spinner, useAction, useApi } from '../ui';

const LABELS: Record<string, [string, string, 'text' | 'number' | 'bool']> = {
  app_name: ['App name', 'Shown in the app and in verification messages', 'text'],
  signup_bonus_points: ['Signup bonus (virtual points)', 'Granted once when an account is verified. 0 disables it.', 'number'],
  maintenance_mode: ['Maintenance mode', 'Blocks the mobile app (admins are unaffected)', 'bool'],
  max_login_attempts: ['Max failed logins', 'Before the account is temporarily locked', 'number'],
  lockout_minutes: ['Lockout duration (minutes)', '', 'number'],
  otp_ttl_minutes: ['Verification code lifetime (minutes)', '', 'number'],
  min_password_length: ['Minimum password length', 'Applies to new passwords', 'number'],
};
function SettingsForm({ group, title, sub }: { group: 'general' | 'security'; title: string; sub: string }) {
  const { can } = useAuth(); const { data, loading, error, reload } = useApi('/settings'); const [v, setV] = useState<any>({}); const { run, busy } = useAction();
  useEffect(() => { if (data) setV(data.settings); }, [data]);
  if (loading && !data) return <Spinner />; if (error) return <ErrorBox msg={error} retry={reload} />;
  const keys = Object.keys(data.groups).filter((k) => data.groups[k] === group); const w = can('settings.write');
  const save = () => run(() => api.put('/settings', Object.fromEntries(keys.map((k) => [k, LABELS[k][2] === 'number' ? Number(v[k]) : v[k]]))), 'Settings saved').then(reload);
  return <div className="col"><div className="page-h"><div><h1>{title}</h1><p>{sub}</p></div></div>
    <Card><div style={{ maxWidth: 520 }}>{keys.map((k) => { const [l, h, t] = LABELS[k]; return <Field key={k} label={l} hint={h}>
      {t === 'bool' ? <label className="chk"><input type="checkbox" disabled={!w} checked={!!v[k]} onChange={(e) => setV({ ...v, [k]: e.target.checked })} />{v[k] ? 'On' : 'Off'}</label>
        : <input type={t} disabled={!w} value={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} />}</Field>; })}
      {w ? <button className="btn primary" disabled={busy} onClick={save}>Save settings</button> : <p className="muted">You have read-only access to settings.</p>}</div></Card></div>;
}
export const GeneralSettings = () => <SettingsForm group="general" title="General settings" sub="App identity, signup bonus and maintenance mode" />;
export const SecuritySettings = () => <SettingsForm group="security" title="Security settings" sub="Login lockout, verification codes and password rules (all changes are audit-logged)" />;
