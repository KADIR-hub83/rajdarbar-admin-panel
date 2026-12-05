import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, ApiError, Params } from './api';
import { useAuth } from './auth';

/* ───── data hook ───── */

/* ───── shared in-memory API cache ───── */

const API_CACHE_TTL = 15_000;
const API_CACHE_MAX_ITEMS = 150;

const apiCache = new Map<string, { data: any; time: number }>();
const apiPending = new Map<string, Promise<any>>();

// Prevent in-flight requests from restoring stale data after invalidation.
let apiCacheGeneration = 0;

async function cachedApiGet<T>(
  key: string,
  load: () => Promise<T>,
  force = false
): Promise<T> {
  const now = Date.now();
  const old = apiCache.get(key);

  if (!force && old && now - old.time < API_CACHE_TTL) {
    return old.data;
  }

  const existing = apiPending.get(key);
  if (existing) return existing as Promise<T>;

  const generation = apiCacheGeneration;

  const task = load()
    .then((data) => {
      // Ignore cache writes from requests started before a cache invalidation.
      if (generation !== apiCacheGeneration) {
        return data;
      }

      // Remove expired entries first.
      for (const [cacheKey, entry] of apiCache.entries()) {
        if (Date.now() - entry.time >= API_CACHE_TTL) {
          apiCache.delete(cacheKey);
        }
      }

      // Keep memory usage bounded.
      if (!apiCache.has(key) && apiCache.size >= API_CACHE_MAX_ITEMS) {
        const oldestKey = apiCache.keys().next().value;
        if (oldestKey !== undefined) {
          apiCache.delete(oldestKey);
        }
      }

      apiCache.set(key, { data, time: Date.now() });
      return data;
    })
    .finally(() => {
      apiPending.delete(key);
    });

  apiPending.set(key, task);
  return task;
}

export function clearApiCache() {
  apiCacheGeneration += 1;
  apiCache.clear();
}

if (typeof window !== 'undefined') {
  window.addEventListener('admin:api-mutation', clearApiCache);
}

export function invalidateApiCache(key: string) {
  apiCacheGeneration += 1;
  apiCache.delete(key);
}

export function invalidateApiCachePrefix(prefix: string) {
  apiCacheGeneration += 1;
  for (const key of apiCache.keys()) {
    if (key.startsWith(prefix)) {
      apiCache.delete(key);
    }
  }
}

/* ───── cached data hook ───── */

export function useApi<T = any>(
  path: string | null,
  params?: Params,
  opts: { live?: boolean } = {}
) {
  const key = path + JSON.stringify(params ?? {});
  const [data, setData] = useState<T | null>(
    () => path ? apiCache.get(key)?.data ?? null : null
  );
  const [loading, setLoading] = useState(!!path && !apiCache.has(key));
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);

  const load = useCallback(async (force = false) => {
    if (!path) return;

    const id = ++seq.current;
    const old = apiCache.get(key);

    if (old) {
      setData(old.data);
      setLoading(false);
    } else {
      setLoading(true);
    }

    try {
      const result = await cachedApiGet<T>(
        key,
        () => api.get<T>(path, params),
        force
      );

      if (id === seq.current) {
        setData(result);
        setError(null);
      }
    } catch (e: any) {
      if (id === seq.current) setError(e.message);
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, [key, path]);

  useEffect(() => {
    setData(apiCache.get(key)?.data ?? null);
    load(false);
  }, [key, load]);

  useEffect(() => {
    if (!opts.live) return;

    let timer: ReturnType<typeof setTimeout>;

    const handler = () => {
      clearTimeout(timer);
      timer = setTimeout(() => load(true), 500);
    };

    window.addEventListener('live', handler);
    return () => {
      window.removeEventListener('live', handler);
      clearTimeout(timer);
    };
  }, [opts.live, load]);

  return {
    data, loading, error,
    reload: () => load(true),
    setData,
  };
}

export const useDebounced = <T,>(v: T, ms = 350) => {
  const [d, setD] = useState(v);
  useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t); }, [v, ms]);
  return d;
};

/* ───── toast ───── */
const ToastCtx = createContext<(msg: string, kind?: 'ok' | 'err') => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: number; msg: string; kind: string }[]>([]);
  const push = useCallback((msg: string, kind: 'ok' | 'err' = 'ok') => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, msg, kind }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4500);
  }, []);
  return <ToastCtx.Provider value={push}>{children}<div className="toasts" role="status">{items.map((i) => <div key={i.id} className={`toast ${i.kind}`}>{i.msg}</div>)}</div></ToastCtx.Provider>;
}
/** Runs an async action, toasts success/failure, returns true on success. */
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<any>, ok?: string) => {
    setBusy(true);
    try { await fn(); if (ok) toast(ok); return true; }
    catch (e: any) { toast(e instanceof ApiError ? e.message : 'Something went wrong', 'err'); return false; }
    finally { setBusy(false); }
  };
  return { run, busy };
}

/* ───── formatting ───── */
export const fmtDT = (s?: string | null) => (s ? new Date(s).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—');
export const fmtD = (s?: string | null) => (s ? new Date(s).toLocaleDateString(undefined, { dateStyle: 'medium' }) : '—');
export const fmtN = (n?: number | null) => (n === null || n === undefined ? '—' : Number(n).toLocaleString());
export const fmtDur = (sec?: number) => { const s = sec ?? 0; const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h}h ${m}m` : `${m}m ${s % 60}s`; };
export const todayStr = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

/* ───── small components ───── */
export const Spinner = () => <div className="spinner" aria-label="Loading" />;
export const Empty = ({ text = 'No records found' }: { text?: string }) => <div className="empty">{text}</div>;
export const ErrorBox = ({ msg, retry }: { msg: string; retry?: () => void }) => <div className="errbox">{msg}{retry && <button className="btn sm" onClick={retry}>Retry</button>}</div>;
export function Badge({ v }: { v?: string | null }) {
  const s = (v ?? '').toLowerCase();
  const tone = ['active', 'won', 'completed', 'settled', 'resolved', 'ok'].includes(s) ? 'good' : ['pending', 'paused', 'draft', 'open', 'normal', 'low'].includes(s) ? 'warn'
    : ['suspended', 'blocked', 'disabled', 'deleted', 'lost', 'cancelled', 'expired', 'urgent', 'high', 'closed'].includes(s) ? 'bad' : 'info';
  return <span className={`badge ${tone}`}>{v ?? '—'}</span>;
}
export const Card = ({ title, actions, children, className = '' }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`card ${className}`}>{(title || actions) && <header className="card-h"><h3>{title}</h3><div className="row gap">{actions}</div></header>}{children}</section>
);
export const Stat = ({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: string }) => (
  <div className={`stat ${tone ?? ''}`}><div className="stat-l">{label}</div><div className="stat-v">{value}</div>{sub && <div className="stat-s">{sub}</div>}</div>
);

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => { const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [onClose]);
  return <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
    <header><h3>{title}</h3><button className="icon-btn" onClick={onClose} aria-label="Close">✕</button></header><div className="modal-b">{children}</div></div></div>;
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

/** Modal with a required reason — used by every sensitive admin action (reasons are written to the audit log). */
export function ReasonModal({ title, intro, submitLabel, danger, onSubmit, onClose, children, needReason = true }: {
  title: string; intro?: ReactNode; submitLabel: string; danger?: boolean; needReason?: boolean;
  onSubmit: (reason: string) => Promise<boolean>; onClose: () => void; children?: ReactNode;
}) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const bad = needReason && reason.trim().length < 3;
  return <Modal title={title} onClose={onClose}>
    {intro && <p className="muted">{intro}</p>}{children}
    {needReason && <Field label="Reason (recorded in the audit log)"><textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500} placeholder="At least 3 characters" autoFocus /></Field>}
    <div className="row end gap"><button className="btn" onClick={onClose}>Cancel</button>
      <button className={`btn ${danger ? 'danger' : 'primary'}`} disabled={bad || busy} onClick={async () => { setBusy(true); const ok = await onSubmit(reason.trim()); setBusy(false); if (ok) onClose(); }}>{busy ? 'Working…' : submitLabel}</button></div>
  </Modal>;
}

export type Col<T = any> = { key: string; label: string; render?: (r: T) => ReactNode; align?: 'right' | 'center'; sort?: string };
export function Table<T = any>({ cols, rows, onRow, loading, empty, sort, onSort }: {
  cols: Col<T>[]; rows?: T[]; onRow?: (r: T) => void; loading?: boolean; empty?: string;
  sort?: { key: string; dir: 'asc' | 'desc' }; onSort?: (key: string) => void;
}) {
  return <div className="table-wrap"><table className="table"><thead><tr>
    {cols.map((c) => <th key={c.key} className={c.align} onClick={c.sort && onSort ? () => onSort(c.sort!) : undefined} style={c.sort ? { cursor: 'pointer' } : undefined}>
      {c.label}{c.sort && sort?.key === c.sort ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}</th>)}</tr></thead>
    <tbody>{loading && !rows?.length ? <tr><td colSpan={cols.length}><Spinner /></td></tr>
      : !rows?.length ? <tr><td colSpan={cols.length}><Empty text={empty} /></td></tr>
      : rows.map((r: any, i) => <tr key={r.id ?? i} className={onRow ? 'clickable' : ''} onClick={onRow ? () => onRow(r) : undefined}>
        {cols.map((c) => <td key={c.key} className={c.align}>{c.render ? c.render(r) : r[c.key] ?? '—'}</td>)}</tr>)}</tbody></table></div>;
}
export function Pager({ data, onPage }: { data?: { page: number; totalPages: number; total: number; pageSize: number } | null; onPage: (p: number) => void }) {
  if (!data) return null;
  const from = data.total ? (data.page - 1) * data.pageSize + 1 : 0, to = Math.min(data.total, data.page * data.pageSize);
  return <div className="pager"><span className="muted">{from}–{to} of {fmtN(data.total)}</span>
    <div className="row gap"><button className="btn sm" disabled={data.page <= 1} onClick={() => onPage(data.page - 1)}>← Prev</button>
      <span className="muted">Page {data.page} / {data.totalPages}</span>
      <button className="btn sm" disabled={data.page >= data.totalPages} onClick={() => onPage(data.page + 1)}>Next →</button></div></div>;
}
export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { v: T; l: string }[]; onChange: (v: T) => void }) {
  return <div className="seg" role="tablist">{options.map((o) => <button key={o.v} role="tab" aria-selected={o.v === value} className={o.v === value ? 'on' : ''} onClick={() => onChange(o.v)}>{o.l}</button>)}</div>;
}
export function Can({ perm, children }: { perm: string; children: ReactNode }) { const { can } = useAuth(); return can(perm) ? <>{children}</> : null; }
export const Avatar = ({ name, url, size = 32 }: { name: string; url?: string | null; size?: number }) =>
  url ? <img className="avatar" src={url} alt="" width={size} height={size} referrerPolicy="no-referrer" /> : <span className="avatar ph" style={{ width: size, height: size, fontSize: size * 0.42 }}>{(name || '?').slice(0, 1).toUpperCase()}</span>;

/** Generic paged list state (page + filters that reset page). */
export function usePaged(initial: Record<string, any> = {}) {
  const [f, setF] = useState<Record<string, any>>({ page: 1, pageSize: 20, ...initial });
  const set = (patch: Record<string, any>) => setF((x) => ({ ...x, page: 1, ...patch }));
  const setPage = (page: number) => setF((x) => ({ ...x, page }));
  return { f, set, setPage };
}
export const DownloadMenu = ({ onPick, label = 'Export' }: { onPick: (f: 'csv' | 'xlsx' | 'pdf') => Promise<any>; label?: string }) => {
  const { run, busy } = useAction();
  return <div className="row gap"><span className="muted">{label}:</span>{(['csv', 'xlsx', 'pdf'] as const).map((f) => <button key={f} className="btn sm" disabled={busy} onClick={() => run(() => onPick(f))}>{f === 'xlsx' ? 'Excel' : f.toUpperCase()}</button>)}</div>;
};
