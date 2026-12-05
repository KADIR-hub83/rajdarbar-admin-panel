/** Render check: mounts the real <App/> in jsdom against a running backend and visits every route. */
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
const BASE = process.env.SMOKE_BASE ?? 'http://localhost:4100';
const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: 'http://localhost/', pretendToBeVisual: true });
const g: any = globalThis;
for (const k of ['window', 'document', 'localStorage', 'navigator', 'HTMLElement', 'Event', 'KeyboardEvent', 'Node', 'location']) Object.defineProperty(g, k, { value: (dom.window as any)[k], configurable: true, writable: true });
g.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }); (dom.window as any).matchMedia = g.matchMedia;
g.ResizeObserver = (dom.window as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
g.WebSocket = class { onopen: any; onclose: any; close() {} send() {} }; g.IS_REACT_ACT_ENVIRONMENT = false;
g.confirm = () => true; g.alert = () => {};
const realFetch = globalThis.fetch;
g.fetch = (u: any, i?: any) => realFetch(typeof u === 'string' && u.startsWith('/') ? BASE + u : u, i);
const errors: string[] = []; const origErr = console.error; console.error = (...a: any[]) => { const s = a.map(String).join(' '); if (!/not wrapped in act|ResizeObserver|width\(0\)/.test(s)) errors.push(s.slice(0, 300)); };

const { api, login } = await import('../src/api');
const React = await import('react'); const { createRoot } = await import('react-dom/client'); const { HashRouter } = await import('react-router-dom');
const { default: App } = await import('../src/App'); const { AuthProvider } = await import('../src/auth'); const { ToastProvider } = await import('../src/ui');

await login(process.env.SMOKE_ADMIN_EMAIL ?? 'owner@example.com', process.env.SMOKE_ADMIN_PASSWORD ?? 'Owner-pass-2026');
const stamp = Date.now().toString(36);
const cat = await api.post('/games/categories', { name: `Cat ${stamp}` });
const game = await api.post('/games', { name: `Render Game ${stamp}`, categoryId: cat.id, rules: 'Pick a number from 0 to 9 to play this game.', config: {} }); await api.post(`/games/${game.id}/status`, { action: 'activate' });
await api.post('/coupons', { code: `RENDER${stamp.toUpperCase()}`, points: 20 }); await api.post('/notifications', { title: 'Render notice', body: 'Hello', type: 'announcement' });
const raw = (m: string, p: string, b?: any, t?: string) => realFetch(BASE + '/api/v1' + p, { method: m, headers: { 'content-type': 'application/json', ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: b ? JSON.stringify(b) : undefined }).then(async (r) => ({ status: r.status, json: await r.json() }));
const email = `render.${stamp}@example.com`; await raw('POST', '/auth/signup', { username: `render_${stamp}`, email, password: 'Passw0rd!x' });
const code = [...fs.readFileSync('/tmp/srv.log', 'utf8').matchAll(new RegExp(`-> ${email.replace(/\./g, '\\.')} \\(\\w+\\): (\\d{6})`, 'g'))].at(-1)![1];
const v = await raw('POST', '/auth/verify-otp', { identifier: email, code }); await raw('POST', `/games/${game.id}/predict`, { type: 'exact', choice: '3', points: 7 }, v.json.accessToken);
await raw('POST', '/support/tickets', { subject: 'Render ticket', message: 'hello support' }, v.json.accessToken);

const routes: [string, RegExp][] = [['/', /Total registered users[\s\S]*Daily user registrations/], ['/users', new RegExp(`render_${stamp}`)], [`/users/${v.json.user.id}`, /Personal information[\s\S]*Admin actions|Admin actions[\s\S]*Personal information/],
  ['/games', new RegExp(`Render Game ${stamp}`)], ['/predictions', /PRD-\d{8}/], ['/points', /Total points issued[\s\S]*signup bonus/i], ['/coupons', new RegExp(`RENDER${stamp.toUpperCase()}`)], ['/reports', /User Registration Report/], ['/notifications', /Render notice/],
  ['/tickets', /Render ticket/], ['/logs', /game\.create|coupon\.create/], ['/admins', /Platform Owner|Super Admin/], ['/roles', /Roles & permissions[\s\S]*Support Agent/], ['/security', /Max failed logins/], ['/settings', /Signup bonus/], ['/profile', /Change password/]];
const root = createRoot(document.getElementById('root')!);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
for (const [path, expect] of routes) {
  window.location.hash = '#' + path; root.render(<HashRouter><ToastProvider><AuthProvider><App /></AuthProvider></ToastProvider></HashRouter>);
  let text = ''; for (let i = 0; i < 40; i++) { await sleep(150); text = document.body.textContent ?? ''; if (expect.test(text)) break; }
  const ok = expect.test(text) && !/Cannot reach the server/.test(text); if (!ok) bad++;
  console.log(ok ? '  ✓' : '  ✗', path, ok ? '' : `\n     got: ${text.slice(0, 200)}`);
  root.render(<div />); await sleep(30);
}
// sidebar shows all 16 menu entries for a super admin
root.render(<HashRouter><ToastProvider><AuthProvider><App /></AuthProvider></ToastProvider></HashRouter>); await sleep(1500);
const links = document.querySelectorAll('.sidebar nav a, .sidebar nav button').length; console.log(`  sidebar entries: ${links}`); if (links !== 16) bad++;
console.log(errors.length ? `React/runtime errors:\n${errors.join('\n')}` : 'no React runtime errors'); console.error = origErr;
console.log(`\nrender check: ${routes.length - bad}/${routes.length} routes ok`); process.exit(bad || errors.length ? 1 : 0);
