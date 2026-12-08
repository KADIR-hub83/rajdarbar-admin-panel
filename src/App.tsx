import { useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react';
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './auth';
import { API_ROOT } from './api';
import { Spinner, useApi } from './ui';
import { ThemeMenu, useTheme } from './theme';
import './layout.css';
import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard, UsersRound, Gamepad2, ChartCandlestick, Target, Gavel, Coins, TicketPercent, CreditCard, ChartPie, Bell,
  BellRing, Headset, ClipboardList, ShieldCheck, KeyRound, HeartPulse, Settings, UserRound, Landmark, LogOut, PanelLeftClose,
  PanelLeftOpen, Wallet, ArrowUpFromLine, Search, CornerDownLeft, ChevronRight, X,
} from 'lucide-react';

const Login = lazy(() => import('./pages/Login'));
const Overview = lazy(() => import('./pages/Overview'));
const Users = lazy(() => import('./pages/Users'));
const UserDetail = lazy(() => import('./pages/UserDetail'));
const Games = lazy(() => import('./pages/Games'));
const Predictions = lazy(() => import('./pages/Predictions'));
const Bids = lazy(() => import('./pages/Bids'));
const Points = lazy(() => import('./pages/Points'));
const Coupons = lazy(() => import('./pages/Coupons'));
const Reports = lazy(() => import('./pages/Reports'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Tickets = lazy(() => import('./pages/Tickets'));
const Logs = lazy(() => import('./pages/Logs'));
const Admins = lazy(() => import('./pages/Admins'));
const Roles = lazy(() => import('./pages/Roles'));
const Markets = lazy(() => import('./pages/MarketsPage'));
const ChartRates = lazy(() => import('./pages/ChartRates'));
const SecuritySettings = lazy(() => import('./pages/Settings').then((m) => ({ default: m.SecuritySettings })));
const GeneralSettings = lazy(() => import('./pages/Settings').then((m) => ({ default: m.GeneralSettings })));
const Profile = lazy(() => import('./pages/Profile'));
const ForcePasswordChange = lazy(() => import('./pages/Profile').then((m) => ({ default: m.ForcePasswordChange })));
const SystemHealth = lazy(() => import('./pages/SystemHealth'));
const BankVerification = lazy(() => import('./pages/BankVerification'));
const Subscriptions = lazy(() => import('./pages/Subscriptions'));
const Referrals = lazy(() => import('./pages/Referrals'));
const Push = lazy(() => import('./pages/Push'));
const FundsPage = lazy(() => import('./pages/Wallet').then((m) => ({ default: m.FundsPage })));
const WithdrawalsPage = lazy(() => import('./pages/Wallet').then((m) => ({ default: m.WithdrawalsPage })));

type Tone = 'green' | 'red' | 'blue' | 'violet' | 'amber' | 'cyan' | 'pink' | 'slate';
type NavItem = { to: string; label: string; icon: LucideIcon; tone: Tone; group: string; perm?: string };

const NAV: NavItem[] = [
  { to: '/', label: 'Overview Dashboard', icon: LayoutDashboard, tone: 'violet', group: 'Dashboard', perm: 'analytics.read' },

  { to: '/users', label: 'User Management', icon: UsersRound, tone: 'blue', group: 'Players & Games', perm: 'users.read' },
  { to: '/games', label: 'Game Management', icon: Gamepad2, tone: 'violet', group: 'Players & Games', perm: 'games.read' },
  { to: '/markets', label: 'Market Management', icon: ChartCandlestick, tone: 'pink', group: 'Players & Games', perm: 'markets.read' },
  { to: '/chart-rates', label: 'Chart Rate Management', icon: ChartCandlestick, tone: 'cyan', group: 'Players & Games', perm: 'chartrates.read' },

  { to: '/predictions', label: 'Prediction Management', icon: Target, tone: 'blue', group: 'Trading', perm: 'predictions.read' },
  { to: '/bids', label: 'Market Bids', icon: Gavel, tone: 'amber', group: 'Trading', perm: 'predictions.read' },
  { to: '/points', label: 'Virtual Points Management', icon: Coins, tone: 'amber', group: 'Trading', perm: 'points.read' },
  { to: '/coupons', label: 'Coupon Management', icon: TicketPercent, tone: 'pink', group: 'Trading', perm: 'coupons.read' },

  { to: '/funds', label: 'Funds Added', icon: Wallet, tone: 'green', group: 'Money', perm: 'funds.read' },
  { to: '/withdrawals', label: 'Withdrawals', icon: ArrowUpFromLine, tone: 'red', group: 'Money', perm: 'withdrawals.read' },
  { to: '/subscriptions', label: 'Subscriptions & Payments', icon: CreditCard, tone: 'blue', group: 'Money' },
  { to: '/referrals', label: 'Referral & Agents', icon: UsersRound, tone: 'violet', group: 'Money', perm: 'users.read' },
  { to: '/bank-verification', label: 'Bank / UPI Verification', icon: Landmark, tone: 'slate', group: 'Money', perm: 'users.read' },

  { to: '/notifications', label: 'Notifications', icon: Bell, tone: 'violet', group: 'Engagement', perm: 'notifications.write' },
  { to: '/push', label: 'Push Notifications', icon: BellRing, tone: 'cyan', group: 'Engagement', perm: 'notifications.write' },
  { to: '/tickets', label: 'Support Tickets', icon: Headset, tone: 'amber', group: 'Engagement', perm: 'tickets.read' },

  { to: '/reports', label: 'Reports & Analytics', icon: ChartPie, tone: 'cyan', group: 'Insights', perm: 'reports.read' },
  { to: '/logs', label: 'Activity Logs', icon: ClipboardList, tone: 'slate', group: 'Insights', perm: 'logs.read' },

  { to: '/admins', label: 'Admin Management', icon: ShieldCheck, tone: 'blue', group: 'System', perm: 'admins.read' },
  { to: '/roles', label: 'Roles & Permissions', icon: KeyRound, tone: 'amber', group: 'System', perm: 'admins.read' },
  { to: '/security', label: 'Security Settings', icon: ShieldCheck, tone: 'red', group: 'System', perm: 'settings.read' },
  { to: '/system-health', label: 'System Health', icon: HeartPulse, tone: 'green', group: 'System', perm: 'settings.read' },
  { to: '/settings', label: 'General Settings', icon: Settings, tone: 'slate', group: 'System', perm: 'settings.read' },
  { to: '/profile', label: 'Profile Settings', icon: UserRound, tone: 'violet', group: 'System' },
];

const matchItem = (path: string) =>
  NAV.filter((n) => (n.to === '/' ? path === '/' : path === n.to || path.startsWith(n.to + '/'))).sort((a, b) => b.to.length - a.to.length)[0];

export default function App() {
  const { me, ready, can, signOut } = useAuth();
  const nav = useNavigate(); const loc = useLocation();
  const [collapsed, setCollapsed] = useState(localStorage.getItem('admin.sidebar') === '1');
  const [open, setOpen] = useState(false); // mobile drawer
  const [backendOnline, setBackendOnline] = useState(false);
  const [menuQ, setMenuQ] = useState('');
  const [palette, setPalette] = useState(false);
  const [now, setNow] = useState(() => new Date());
  useTheme();

  // badge counts (shared cache with the Overview page)
  const ov = useApi<any>(can('analytics.read') ? '/analytics/overview' : null, {}, { live: true });
  const openTickets = Number(ov.data?.open_tickets ?? 0);

  useEffect(() => {
    let active = true;
    const checkBackend = async () => {
      try {
        const healthUrl = API_ROOT ? `${new URL(API_ROOT).origin}/health` : '/health';
        const res = await fetch(healthUrl, { method: 'GET', cache: 'no-store' });
        const data = await res.json().catch(() => null);
        if (active) setBackendOnline(res.ok && data?.status === 'ok');
      } catch { if (active) setBackendOnline(false); }
    };
    void checkBackend();
    const timer = window.setInterval(checkBackend, 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 15000); return () => clearInterval(t); }, []);
  useEffect(() => { localStorage.setItem('admin.sidebar', collapsed ? '1' : '0'); }, [collapsed]);
  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p); } };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, []);

  const items = useMemo(() => (me ? NAV.filter((n) => !n.perm || can(n.perm)) : []), [me, can]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ready) return <div className="center-screen"><Spinner /></div>;
  if (!me) return <Login />;
  if (me.mustChangePassword) return <ForcePasswordChange />;
  const landing = items[0]?.to ?? '/profile';
  const current = matchItem(loc.pathname);
  const CurIcon = current?.icon ?? LayoutDashboard;

  const q = menuQ.trim().toLowerCase();
  const shown = q ? items.filter((n) => n.label.toLowerCase().includes(q)) : items;
  const groups = shown.reduce<Record<string, NavItem[]>>((a, n) => ((a[n.group] ??= []).push(n), a), {});
  const badge = (to: string) => (to === '/tickets' && openTickets > 0 ? openTickets : 0);

  return <div className={`shell ${collapsed ? 'collapsed' : ''} ${open ? 'drawer-open' : ''}`}>
    <aside className="sidebar sb" aria-label="Main navigation">
 <div className="sb-brand">
  <span className="sb-logo">
    <img src="/mainlogo.png" alt="RajDarbar Logo" />
  </span>

  <span className="brand-t sb-brand-t">
    <b>RAJ Darbar</b>
    <small>Admin Console</small>
  </span>

  <button
    className="sb-x"
    aria-label="Close menu"
    onClick={() => setOpen(false)}
  >
    <X size={18} />
  </button>
</div>

      <label className="sb-search">
        <Search size={15} />
        <input value={menuQ} onChange={(e) => setMenuQ(e.target.value)} placeholder="Search menu…" aria-label="Search menu" />
      </label>

      <nav className="sb-nav">
        {Object.entries(groups).map(([g, list]) => <div className="sb-group" key={g}>
          <div className="sb-gl">{g}</div>
          {list.map((n) => {
            const Icon = n.icon; const b = badge(n.to);
            return <NavLink key={n.to} to={n.to} end={n.to === '/'} title={n.label} className={({ isActive }) => `sb-link t-${n.tone}${isActive ? ' on' : ''}`}>
              <i className="sb-ico"><Icon size={18} strokeWidth={2} /></i>
              <span className="sb-txt">{n.label}</span>
              {b > 0 && <em className="sb-badge">{b > 99 ? '99+' : b}</em>}
            </NavLink>;
          })}
        </div>)}
        {!shown.length && <div className="sb-none">No menu matches “{menuQ}”</div>}
      </nav>

      <div className="sb-foot">
        <NavLink to="/profile" className="sb-user" title="Profile">
          <span className="sb-av">{(me.name || '?').slice(0, 1).toUpperCase()}</span>
          <span className="sb-ut"><b>{me.name}</b><small>{me.role.replace('_', ' ')}</small></span>
        </NavLink>
        <button className="sb-out" title="Logout" aria-label="Logout" onClick={async () => { await signOut(); nav('/'); }}><LogOut size={17} /></button>
      </div>
    </aside>
    {open && <div className="scrim" onClick={() => setOpen(false)} />}

    <div className="main">
      <header className="topbar tb">
        <button className="icon-btn tb-btn" aria-label="Toggle sidebar" onClick={() => (window.innerWidth < 900 ? setOpen(!open) : setCollapsed(!collapsed))}>
          {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>

        <div className="tb-crumb">
          <span className={`tb-ci t-${current?.tone ?? 'violet'}`}><CurIcon size={16} /></span>
          <span className="tb-path"><small>Admin <ChevronRight size={11} /> {current?.group ?? 'Panel'}</small><b>{current?.label ?? 'Admin'}</b></span>
        </div>

        <button className="tb-search" onClick={() => setPalette(true)} aria-label="Jump to page">
          <Search size={15} /><span>Jump to page…</span><kbd>⌘K</kbd>
        </button>

        <div className="grow" />
        <div className="tb-clock" title="India time"><b>{now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</b><small>{now.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' })}</small></div>
        <span className={`live tb-live ${backendOnline ? 'up' : ''}`} title={backendOnline ? 'Backend API connected' : 'Backend API disconnected'}><i />{backendOnline ? 'Online' : 'Offline'}</span>
        <ThemeMenu />
        <NavLink to="/profile" className="tb-user" title="Profile"><span className="sb-av">{(me.name || '?').slice(0, 1).toUpperCase()}</span><span className="who"><b>{me.name}</b><small>{me.role.replace('_', ' ')}</small></span></NavLink>
      </header>

      <main className="content">
        <Suspense fallback={<div className="center-screen"><Spinner /></div>}>
        <Routes>
          <Route path="/" element={can('analytics.read') ? <Overview /> : <Navigate to={landing} replace />} />
          <Route path="/bank-verification" element={<BankVerification />} />
          <Route path="/users" element={<Users />} /><Route path="/users/:id" element={<UserDetail />} />
          <Route path="/games" element={<Games />} /><Route path="/predictions" element={<Predictions />} /><Route path="/bids" element={<Bids />} />
          <Route path="/markets" element={can('markets.read') ? <Markets /> : <Navigate to={landing} replace />} />
          <Route path="/chart-rates" element={can('chartrates.read') ? <ChartRates /> : <Navigate to={landing} replace />} />
          <Route path="/points" element={<Points />} /><Route path="/coupons" element={<Coupons />} />
          <Route path="/funds" element={can('funds.read') ? <FundsPage /> : <Navigate to={landing} replace />} />
          <Route path="/withdrawals" element={can('withdrawals.read') ? <WithdrawalsPage /> : <Navigate to={landing} replace />} />
          <Route path="/subscriptions" element={<Subscriptions />} />
          <Route
  path="/referrals"
  element={can('users.read') ? <Referrals /> : <Navigate to={landing} replace />}
/>
          <Route path="/push" element={can('notifications.write') ? <Push /> : <Navigate to={landing} replace />} />
          <Route path="/reports" element={<Reports />} /><Route path="/notifications" element={<Notifications />} />
          <Route path="/tickets" element={<Tickets />} /><Route path="/logs" element={<Logs />} />
          <Route path="/admins" element={<Admins />} /><Route path="/roles" element={<Roles />} />
          <Route path="/security" element={<SecuritySettings />} />
          <Route path="/system-health" element={can('settings.read') ? <SystemHealth /> : <Navigate to={landing} replace />} /><Route path="/settings" element={<GeneralSettings />} />
          <Route path="/profile" element={<Profile />} /><Route path="*" element={<Navigate to={landing} replace />} />
        </Routes>
        </Suspense>
      </main>
    </div>

    {palette && <Palette items={items} onClose={() => setPalette(false)} onPick={(to) => { setPalette(false); nav(to); }} />}
  </div>;
}

/** ⌘K / Ctrl+K quick page switcher. */
function Palette({ items, onPick, onClose }: { items: NavItem[]; onPick: (to: string) => void; onClose: () => void }) {
  const [q, setQ] = useState(''); const [i, setI] = useState(0); const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const list = items.filter((n) => (n.label + ' ' + n.group).toLowerCase().includes(q.trim().toLowerCase()));
  useEffect(() => setI(0), [q]);
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
    else if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(x + 1, list.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(x - 1, 0)); }
    else if (e.key === 'Enter' && list[i]) onPick(list[i].to);
  };
  return <div className="pal-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
    <div className="pal" role="dialog" aria-modal="true" aria-label="Jump to page" onKeyDown={key}>
      <div className="pal-in"><Search size={17} /><input ref={ref} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Where do you want to go?" /><kbd>esc</kbd></div>
      <div className="pal-list">
        {list.map((n, k) => { const I = n.icon; return <button key={n.to} className={`pal-row ${k === i ? 'on' : ''}`} onMouseEnter={() => setI(k)} onClick={() => onPick(n.to)}>
          <span className={`sb-ico t-${n.tone}`}><I size={17} /></span><span className="pal-t">{n.label}<small>{n.group}</small></span>{k === i && <CornerDownLeft size={14} />}</button>; })}
        {!list.length && <div className="empty">No page found</div>}
      </div>
    </div>
  </div>;
}