/** Centralised API client for the admin panel: token storage, silent refresh, downloads, live socket. */
export const API_ROOT: string = (((import.meta as any).env?.VITE_API_URL as string) ?? '').replace(/\/$/, '');
const BASE = `${API_ROOT}`;
const KEY = 'admin.tokens';

type Tokens = { accessToken: string; refreshToken: string };
const mem: Record<string, string> = {};
const store = {
  get: (k: string) => (typeof localStorage !== 'undefined' ? localStorage.getItem(k) : mem[k] ?? null),
  set: (k: string, v: string) => (typeof localStorage !== 'undefined' ? localStorage.setItem(k, v) : void (mem[k] = v)),
  del: (k: string) => (typeof localStorage !== 'undefined' ? localStorage.removeItem(k) : void delete mem[k]),
};
export const tokens = {
  get: (): Tokens | null => { try { return JSON.parse(store.get(KEY) || 'null'); } catch { return null; } },
  set: (t: Tokens) => store.set(KEY, JSON.stringify(t)),
  clear: () => store.del(KEY),
};

function notifyMutation() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('admin:api-mutation'));
  }
}

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: any[]) { super(message); }
}

export type Params = Record<string, string | number | boolean | undefined | null>;
const qs = (p?: Params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(p ?? {})) if (v !== undefined && v !== null && v !== '') u.set(k, String(v));
  const s = u.toString();
  return s ? `?${s}` : '';
};

let refreshing: Promise<boolean> | null = null;
async function refresh(): Promise<boolean> {
  const t = tokens.get();
  if (!t) return false;
  refreshing ??= (async () => {
    try {
      const r = await fetch(`${BASE}/auth/refresh`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ refreshToken: t.refreshToken }) });
      if (!r.ok) return false;
      tokens.set(await r.json());
      return true;
    } catch { return false; } finally { setTimeout(() => (refreshing = null), 0); }
  })();
  return refreshing;
}

async function request(method: string, path: string, o: { params?: Params; body?: unknown; blob?: boolean } = {}, retried = false): Promise<any> {
  const t = tokens.get();
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}${qs(o.params)}`, {
      method,
      headers: { ...(o.body !== undefined ? { 'content-type': 'application/json' } : {}), ...(t ? { authorization: `Bearer ${t.accessToken}` } : {}) },
      body: o.body !== undefined ? JSON.stringify(o.body) : undefined,
    });
  } catch { throw new ApiError(0, 'NETWORK', 'Cannot reach the server. Check your connection.'); }
  if (res.status === 401 && !retried && !path.startsWith('/auth/login') && t) {
    if (await refresh()) return request(method, path, o, true);
    tokens.clear(); window.dispatchEvent(new Event('auth:expired'));
  }
  if (!res.ok) {
    let e: any = {};
    try { e = (await res.json()).error ?? {}; } catch { /* non-json */ }
    throw new ApiError(res.status, e.code ?? 'ERROR', e.message ?? `Request failed (${res.status})`, e.details);
  }
  if (method.toUpperCase() !== 'GET') notifyMutation();

  if (o.blob) return { blob: await res.blob(), filename: /filename="?([^";]+)"?/.exec(res.headers.get('content-disposition') || '')?.[1] ?? 'download' };
  return res.status === 204 ? null : res.json();
}

export const api = {
  get: <T = any>(path: string, params?: Params): Promise<T> => request('GET', path, { params }),
  post: <T = any>(path: string, body?: unknown): Promise<T> => request('POST', path, { body: body ?? {} }),
  patch: <T = any>(path: string, body: unknown): Promise<T> => request('PATCH', path, { body }),
  put: <T = any>(path: string, body: unknown): Promise<T> => request('PUT', path, { body }),
  del: <T = any>(path: string, body?: unknown): Promise<T> => request('DELETE', path, { body: body ?? {} }),
  async download(path: string, params?: Params) {
    const { blob, filename } = await request('GET', path, { params, blob: true });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  },
  async openPdf(path: string, params?: Params) { // opens the PDF in a tab so it can be printed
    const { blob } = await request('GET', path, { params, blob: true });
    window.open(URL.createObjectURL(blob), '_blank');
  },
};

export const referralAdminApi = {
  settings: () => api.get('/referrals/settings'),

  updateSettings: (body: Record<string, unknown>) =>
    api.patch('/referrals/settings', body),

  events: (params?: Params) =>
    api.get('/referrals/events', params),

  agents: () => api.get('/referrals/agents'),
};

export async function login(email: string, password: string) {
  const r = await request('POST', '/auth/login', {
    body: {
      email: email.trim(),
      password
    }
  });

  tokens.set({
    accessToken: r.accessToken,
    refreshToken: r.refreshToken
  });

  notifyMutation();
  return r.admin;
}
export async function logout() {
  try { await request('POST', '/auth/logout', { body: {} }); } catch { /* ignore */ }
  tokens.clear();
  notifyMutation();
}

/** Realtime channel. Calls onEvent on each backend activity push; reconnects with backoff. Returns a stop function. */
export function connectLive(onEvent: (events: string[]) => void, onState: (up: boolean) => void) {
  let ws: WebSocket | null = null, stopped = false, delay = 1000, timer: any;
  const open = () => {
    const base = new URL(API_ROOT).origin || location.origin;
    ws = new WebSocket(base.replace(/^http/, 'ws') + '/ws');
    ws.onopen = () => { const t = tokens.get(); if (t) ws!.send(JSON.stringify({ type: 'auth', token: t.accessToken })); else ws!.close(); };
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.type === 'ready') { delay = 1000; onState(true); }
      if (d.type === 'activity') onEvent(d.events);
    };
    ws.onclose = async () => {
      onState(false);
      if (stopped) return;
      await refresh(); // the access token may have expired
      timer = setTimeout(open, delay); delay = Math.min(delay * 2, 30000);
    };
  };
  open();
  return () => { stopped = true; clearTimeout(timer); ws?.close(); };
}



