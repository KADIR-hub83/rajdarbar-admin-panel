/** Contract smoke test: drives the panel's real API client against a running backend (default http://localhost:4100).
 *  Needs the backend in development mode (verification codes are read from SMOKE_LOG) and a Super Admin (SMOKE_ADMIN_EMAIL / SMOKE_ADMIN_PASSWORD). */
import fs from 'node:fs';
const BASE = process.env.SMOKE_BASE ?? 'http://localhost:4100';
const realFetch = globalThis.fetch;
(globalThis as any).fetch = (u: any, i?: any) => realFetch(typeof u === 'string' && u.startsWith('/') ? BASE + u : u, i);
(globalThis as any).window = { dispatchEvent() {}, location: { origin: BASE } };
(globalThis as any).Event = class { constructor(public type: string) {} };
const { api, login, tokens, ApiError } = await import('../src/api');

let pass = 0; const fails: string[] = [];
const ok = (name: string, cond: any, extra = '') => { if (cond) pass++; else { fails.push(`${name} ${extra}`); console.log('  ✗', name, extra); } };
const must = async <T,>(name: string, fn: () => Promise<T>): Promise<T | undefined> => { try { const r = await fn(); pass++; return r; } catch (e: any) { fails.push(`${name}: ${e.message}`); console.log('  ✗', name, '→', e.message); } };
const raw = async (m: string, p: string, body?: any, token?: string) => { const r = await realFetch(BASE + '/api/v1' + p, { method: m, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, json: await r.json().catch(() => null) }; };
const lastOtp = (t: string) => { const m = [...fs.readFileSync(process.env.SMOKE_LOG ?? '/tmp/srv.log', 'utf8').matchAll(new RegExp(`-> ${t.replace(/[+]/g, '\\+')} \\(\\w+\\): (\\d{6})`, 'g'))]; return m.at(-1)![1]; };

const me = await login(process.env.SMOKE_ADMIN_EMAIL ?? 'owner@example.com', process.env.SMOKE_ADMIN_PASSWORD ?? 'Owner-pass-2026');
ok('login returns admin', me.role === 'super_admin');
const who = await api.get('/auth/me'); ok('/auth/me has permissions', who.permissions.includes('*'));

// seed real data through the same endpoints the UI uses
const stamp = Date.now().toString(36);
const cat = await must('create category', () => api.post('/games/categories', { name: `Numbers ${stamp}`, description: 'Digit games', sortOrder: 1 }));
const game = await must('create game', () => api.post('/games', { name: `Lucky Digit ${stamp}`, description: 'Pick a digit', categoryId: cat.id, rules: 'Pick a number from 0 to 9. The result comes from a committed seed.', config: { number_min: 0, number_max: 9, stake_min: 1, stake_max: 50, parity_multiplier: 2, round_minutes: 60, max_predictions_per_round: 5 } }));
await must('activate game', () => api.post(`/games/${game.id}/status`, { action: 'activate' }));
const coupon = await must('create auto coupon', () => api.post('/coupons', { points: 40, maxRedemptions: 5, perUserLimit: 1, description: 'smoke' }));
ok('auto coupon code', /^PROMO-/.test(coupon?.code ?? ''));
await must('create custom coupon', () => api.post('/coupons', { code: `HELLO${stamp.toUpperCase()}`, points: 10, expiresAt: new Date(Date.now() + 864e5).toISOString(), maxRedemptions: null, perUserLimit: 2 }));
await must('notification broadcast', () => api.post('/notifications', { title: 'Hello players', body: 'Games are live', type: 'announcement', userId: null, expiresAt: null }));

// a real user signs up, verifies, predicts, opens a ticket
const email = `smoke.${stamp}@example.com`;
ok('signup', (await raw('POST', '/auth/signup', { username: `smoke_${stamp}`, email, password: 'Passw0rd!x' })).status === 201);
const v = await raw('POST', '/auth/verify-otp', { identifier: email, code: lastOtp(email) }); ok('verify', v.status === 200, JSON.stringify(v.json));
const ut = v.json.accessToken; const uid = v.json.user.id;
ok('predict', (await raw('POST', `/games/${game.id}/predict`, { type: 'exact', choice: '4', points: 10 }, ut)).status === 201);
ok('predict parity', (await raw('POST', `/games/${game.id}/predict`, { type: 'parity', choice: 'odd', points: 5 }, ut)).status === 201);
ok('redeem', (await raw('POST', '/coupons/redeem', { code: coupon.code }, ut)).status === 200);
const tk = await raw('POST', '/support/tickets', { subject: 'Need help', message: 'Hello support' }, ut); ok('ticket', tk.status === 201);

// every list/read the pages perform
const reads: [string, any?][] = [
  ['/analytics/overview'], ['/analytics/today'], ['/analytics/charts', { range: '7d' }], ['/analytics/charts', { range: 'today' }], ['/analytics/charts', { range: 'yesterday' }], ['/analytics/charts', { range: '30d' }], ['/analytics/charts', { range: 'custom', from: '2026-01-01', to: '2026-01-31' }],
  ['/users', { page: 1, pageSize: 20, sort: 'created_at', dir: 'desc' }], ['/users', { search: stamp, status: 'active', sort: 'balance', dir: 'asc' }],
  [`/users/${uid}`], [`/users/${uid}/ledger`], [`/users/${uid}/predictions`], [`/users/${uid}/logins`], [`/users/${uid}/activity`],
  ['/games', { page: 1 }], ['/games/categories'], [`/games/${game.id}`], [`/games/${game.id}/rounds`], ['/predictions', { status: 'pending', gameId: game.id }], ['/predictions', { from: '2026-01-01', to: '2030-01-01', userId: uid }],
  ['/points/summary'], ['/points/ledger', { kind: 'game_stake', search: 'x' }], ['/coupons'], ['/coupons', { status: 'active' }], ['/coupons', { status: 'paused' }], ['/coupons', { status: 'expired' }], ['/coupons/redemptions'],
  ['/notifications'], ['/tickets'], ['/tickets', { status: 'open' }], [`/tickets/${tk.json.id}`], ['/logs'], ['/logs', { action: 'game', targetType: 'game' }],
  ['/admins'], ['/roles'], ['/settings'], ['/auth/login-history'], [`/admins/${me.id}/logins`], [`/admins/${me.id}/activity`],
];
for (const t of ['registrations', 'active-users', 'game-activity', 'predictions', 'points', 'coupons', 'admin-activity']) reads.push([`/reports/${t}`, { range: 'custom', from: '2026-01-01', to: new Date().toISOString().slice(0, 10), page: 1, pageSize: 25 }]);
for (const [p, q] of reads) await must(`GET ${p}${q ? '?' + new URLSearchParams(q as any) : ''}`, () => api.get(p, q));

const ov = await api.get('/analytics/overview'); ok('overview shows our user', ov.total_users >= 1 && ov.total_predictions >= 2, JSON.stringify(ov));
const detail = await api.get(`/users/${uid}`); ok('detail balance = 100+40-15', detail.points.balance === 125, String(detail.points.balance));
const rep = await api.get('/reports/predictions', { range: 'custom', from: '2026-01-01', to: new Date().toISOString().slice(0, 10) }); ok('report rows', rep.total >= 2 && rep.columns.length > 5);

// admin actions the UI exposes
await must('award', () => api.post(`/users/${uid}/points`, { type: 'award', amount: 25, reason: 'Smoke award' }));
await must('points/adjust deduct', () => api.post('/points/adjust', { userId: uid, type: 'deduct', amount: 5, reason: 'Smoke deduct' }));
await must('edit user', () => api.patch(`/users/${uid}`, { fullName: 'Smoke Tester', reason: 'Smoke edit' }));
await must('suspend', () => api.post(`/users/${uid}/status`, { action: 'suspend', reason: 'Smoke suspend' }));
await must('reactivate', () => api.post(`/users/${uid}/status`, { action: 'reactivate', reason: 'Smoke reactivate' }));
await must('block', () => api.post(`/users/${uid}/status`, { action: 'block', reason: 'Smoke block' }));
await must('unblock', () => api.post(`/users/${uid}/status`, { action: 'unblock', reason: 'Smoke unblock' }));
await must('reset password', async () => { await new Promise((r) => setTimeout(r, 100)); return api.post(`/users/${uid}/reset-password`); }).catch(() => {});
const rounds = await api.get(`/games/${game.id}/rounds`); const open = rounds.items.find((r: any) => r.status === 'open'); ok('open round exists', !!open);
await must('settle round', () => api.post(`/rounds/${open.id}/settle`));
const after = await api.get('/predictions', { gameId: game.id }); ok('predictions settled', after.items.every((p: any) => p.status === 'completed'));
const det = await api.get(`/predictions/${after.items[0].id}`); ok('prediction detail reveals seed', /^[0-9a-f]{64}$/.test(det.seed ?? ''));
await must('ticket reply', () => api.post(`/tickets/${tk.json.id}/messages`, { message: 'We are on it' }));
await must('ticket update', () => api.patch(`/tickets/${tk.json.id}`, { status: 'resolved', priority: 'high' }));
await must('coupon pause/activate/edit/delete', async () => { await api.post(`/coupons/${coupon.id}/status`, { action: 'pause' }); await api.post(`/coupons/${coupon.id}/status`, { action: 'activate' }); await api.patch(`/coupons/${coupon.id}`, { points: 45 }); await api.del(`/coupons/${coupon.id}`); });
await must('game edit/pause/disable/delete', async () => { await api.patch(`/games/${game.id}`, { name: `Lucky ${stamp}`, rules: 'Pick a number from 0 to 9. Updated rules text here.', config: { round_minutes: 30 } }); await api.post(`/games/${game.id}/status`, { action: 'pause' }); await api.post(`/games/${game.id}/status`, { action: 'disable' }); await api.del(`/games/${game.id}`); });
await must('category edit/delete', async () => { await api.patch(`/games/categories/${cat.id}`, { name: `Numbers2 ${stamp}` }); await api.del(`/games/categories/${cat.id}`); });
await must('create admin + role', async () => { const r = await api.post('/roles', { name: `qa_${stamp}`, label: 'QA', description: 'smoke', permissions: ['users.read', 'analytics.read'] }); await api.put(`/roles/${r.id}/permissions`, { permissions: ['users.read'] }); const a = await api.post('/admins', { name: 'Temp Admin', email: `tmp.${stamp}@example.com`, role: `qa_${stamp}`, password: 'Temporary-123' }); await api.patch(`/admins/${a.id}`, { name: 'Temp Admin 2', role: 'analyst' }); await api.post(`/admins/${a.id}/status`, { action: 'suspend' }); await api.post(`/admins/${a.id}/status`, { action: 'reactivate' }); await api.del(`/admins/${a.id}`); await api.del(`/roles/${r.id}`); });
await must('settings save', () => api.put('/settings', { signup_bonus_points: 100, maintenance_mode: false, max_login_attempts: 5 }));
await must('profile update', () => api.patch('/auth/me', { name: 'Platform Owner' }));
await must('delete user', () => api.del(`/users/${uid}`, { reason: 'Smoke cleanup' }));
const logs = await api.get('/logs', { pageSize: 100 }); ok('audit log captured actions', ['points.award', 'user.suspend', 'game.create', 'round.settle_early', 'user.delete'].every((a) => logs.items.some((l: any) => l.action === a)));

// token refresh: a broken access token is silently refreshed and the call succeeds
const t = tokens.get()!; tokens.set({ ...t, accessToken: t.accessToken.slice(0, -3) + 'xxx' });
await must('auto-refresh on 401', () => api.get('/auth/me')); ok('tokens rotated', tokens.get()!.refreshToken !== t.refreshToken);
try { await api.get('/users/999999'); ok('404 surfaces as ApiError', false); } catch (e: any) { ok('404 surfaces as ApiError', e instanceof ApiError && e.status === 404); }
await api.post('/auth/logout'); tokens.clear();

console.log(`\nadmin panel smoke: ${pass} passed, ${fails.length} failed`);
process.exit(fails.length ? 1 : 0);
