import { useEffect, useRef, useState } from 'react';
import { Monitor, Moon, Palette, Sun } from 'lucide-react';

export type Mode = 'light' | 'dark' | 'auto';
export const ACCENTS = [
  { id: 'violet', c: '#7c3aed', l: 'Violet' },
  { id: 'blue', c: '#2563eb', l: 'Blue' },
  { id: 'emerald', c: '#059669', l: 'Emerald' },
  { id: 'orange', c: '#ea580c', l: 'Orange' },
  { id: 'rose', c: '#e11d48', l: 'Rose' },
  { id: 'mono', c: '#27272a', l: 'Classic' },
] as const;

const read = (k: string, d: string) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };

/** Applies mode (light / dark / follow-system) + accent colour to <html>. Persists both. */
export function useTheme() {
  const [mode, setMode] = useState<Mode>(() => read('admin.themeMode', read('admin.theme', 'auto')) as Mode);
  const [accent, setAccent] = useState<string>(() => read('admin.accent', 'violet'));

  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = mode === 'dark' || (mode === 'auto' && mq.matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    };
    apply(); write('admin.themeMode', mode); write('admin.theme', mode === 'auto' ? (mq.matches ? 'dark' : 'light') : mode);
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [mode]);

  useEffect(() => { document.documentElement.dataset.accent = accent; write('admin.accent', accent); }, [accent]);
  return { mode, setMode, accent, setAccent };
}

/** Topbar button + popover: Light / Dark / Auto and accent colour. */
export function ThemeMenu() {
  const { mode, setMode, accent, setAccent } = useTheme();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', h); document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
  }, [open]);
  const Icon = mode === 'dark' ? Moon : mode === 'light' ? Sun : Monitor;
  return <div className="theme-menu" ref={ref}>
    <button className="icon-btn" aria-label="Colour mode" aria-expanded={open} onClick={() => setOpen(!open)}><Icon size={17} /></button>
    {open && <div className="theme-pop" role="dialog" aria-label="Colour mode">
      <div className="tp-h"><Palette size={15} /> Appearance</div>
      <div className="seg tp-seg">
        {([['light', 'Light', Sun], ['dark', 'Dark', Moon], ['auto', 'Auto', Monitor]] as const).map(([v, l, I]) =>
          <button key={v} className={mode === v ? 'on' : ''} onClick={() => setMode(v)}><I size={13} /> {l}</button>)}
      </div>
      <div className="tp-l">Accent colour</div>
      <div className="swatches">{ACCENTS.map((a) =>
        <button key={a.id} title={a.l} aria-label={a.l} className={accent === a.id ? 'on' : ''} style={{ background: a.c }} onClick={() => setAccent(a.id)} />)}</div>
    </div>}
  </div>;
}
