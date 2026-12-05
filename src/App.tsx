import { useEffect, useState, lazy, Suspense } from 'react';
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './auth';
import { API_ROOT } from './api';
import { Spinner } from './ui';

import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard,
  UsersRound,
  Gamepad2,
  ChartCandlestick,
  Target,
  Gavel,
  Coins,
  TicketPercent,
  CreditCard,
  ChartPie,
  Bell,
  Headset,
  ClipboardList,
  ShieldCheck,
  KeyRound,
  HeartPulse,
  Settings,
  UserRound,
  Landmark,
  LogOut,
  Menu,
  Sun,
  Moon,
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

const SecuritySettings = lazy(() =>
  import('./pages/Settings').then((m) => ({ default: m.SecuritySettings }))
);
const GeneralSettings = lazy(() =>
  import('./pages/Settings').then((m) => ({ default: m.GeneralSettings }))
);
const Profile = lazy(() => import('./pages/Profile'));
const ForcePasswordChange = lazy(() =>
  import('./pages/Profile').then((m) => ({ default: m.ForcePasswordChange }))
);
const SystemHealth = lazy(() => import('./pages/SystemHealth'));
const BankVerification = lazy(() => import('./pages/BankVerification'));
const Subscriptions = lazy(() => import('./pages/Subscriptions'));
const Push = lazy(() => import('./pages/Push'));


const NAV: { to: string; label: string; icon: LucideIcon; perm?: string }[] = [
  { to: '/', label: 'Overview Dashboard', icon: LayoutDashboard, perm: 'analytics.read' },
  { to: '/users', label: 'User Management', icon: UsersRound, perm: 'users.read' },
  { to: '/games', label: 'Game Management', icon: Gamepad2, perm: 'games.read' },
  { to: '/markets', label: 'Market Management', icon: ChartCandlestick, perm: 'markets.read' },
  { to: '/predictions', label: 'Prediction Management', icon: Target, perm: 'predictions.read' },
  { to: '/bids', label: 'Market Bids', icon: Gavel, perm: 'predictions.read' },
  { to: '/points', label: 'Virtual Points Management', icon: Coins, perm: 'points.read' },
  { to: '/coupons', label: 'Coupon Management', icon: TicketPercent, perm: 'coupons.read' },
  { to: '/subscriptions', label: 'Subscriptions & Payments', icon: CreditCard },
  { to: '/reports', label: 'Reports & Analytics', icon: ChartPie, perm: 'reports.read' },
  { to: '/notifications', label: 'Notifications', icon: Bell, perm: 'notifications.write' },
  { to: '/push', label: 'Push Notifications', icon: Bell, perm: 'notifications.write' },
  { to: '/tickets', label: 'Support Tickets', icon: Headset, perm: 'tickets.read' },
  { to: '/logs', label: 'Activity Logs', icon: ClipboardList, perm: 'logs.read' },
  { to: '/admins', label: 'Admin Management', icon: ShieldCheck, perm: 'admins.read' },
  { to: '/roles', label: 'Roles & Permissions', icon: KeyRound, perm: 'admins.read' },
  { to: '/security', label: 'Security Settings', icon: ShieldCheck, perm: 'settings.read' },
  { to: '/system-health', label: 'System Health', icon: HeartPulse, perm: 'settings.read' },
  { to: '/settings', label: 'General Settings', icon: Settings, perm: 'settings.read' },
  { to: '/profile', label: 'Profile Settings', icon: UserRound },
  { to: '/bank-verification', label: 'Bank / UPI Verification', icon: Landmark, perm: 'users.read' },
];


export default function App() {
  const { me, ready, can, signOut } = useAuth();
  const nav = useNavigate(); const loc = useLocation();
  const [collapsed, setCollapsed] = useState(localStorage.getItem('admin.sidebar') === '1');
  const [open, setOpen] = useState(false); // mobile drawer
  const [backendOnline, setBackendOnline] = useState(false);

  useEffect(() => {
    let active = true;

    const checkBackend = async () => {
      try {
        const healthUrl = API_ROOT
          ? `${new URL(API_ROOT).origin}/health`
          : '/health';

        const res = await fetch(healthUrl, {
          method: 'GET',
          cache: 'no-store',
        });

        const data = await res.json().catch(() => null);

        if (active) {
          setBackendOnline(res.ok && data?.status === 'ok');
        }
      } catch {
        if (active) setBackendOnline(false);
      }
    };

    void checkBackend();
    const timer = window.setInterval(checkBackend, 30000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);
  const [dark, setDark] = useState(() => (document.documentElement.dataset.theme ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark');
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; localStorage.setItem('admin.theme', dark ? 'dark' : 'light'); }, [dark]);
  useEffect(() => { localStorage.setItem('admin.sidebar', collapsed ? '1' : '0'); }, [collapsed]);
  useEffect(() => setOpen(false), [loc.pathname]);

  if (!ready) return <div className="center-screen"><Spinner /></div>;
  if (!me) return <Login />;
  if (me.mustChangePassword) return <ForcePasswordChange />;
  const items = NAV.filter((n) => !n.perm || can(n.perm));
  const landing = items[0]?.to ?? '/profile';

  return <div className={`shell ${collapsed ? 'collapsed' : ''} ${open ? 'drawer-open' : ''}`}>
    <aside className="sidebar" aria-label="Main navigation">

<div className="brand">
  <img
    src="/src/mainlogo.png"
    alt="RajDarbar Logo"
    className="logo"
  />
  <span className="brand-t">RAJ Darbar Admin</span>
</div>

      <nav>
       
{items.map((n) => {
  const Icon = n.icon;

  return (
    <NavLink
      key={n.to}
      to={n.to}
      end={n.to === '/'}
      title={n.label}
      className={({ isActive }) => (isActive ? 'on' : '')}
    >
      <i className="nav-icon">
        <Icon size={19} strokeWidth={1.8} />
      </i>

      <span>{n.label}</span>
    </NavLink>
  );
})}

<button
  className="navbtn"
  title="Logout"
  onClick={async () => {
    await signOut();
    nav('/');
  }}
>
  <i className="nav-icon">
    <LogOut size={19} strokeWidth={1.8} />
  </i>
  <span>Logout</span>
</button>

        </nav>
    </aside>
    {open && <div className="scrim" onClick={() => setOpen(false)} />}
    <div className="main">
      <header className="topbar">
        <button className="icon-btn" aria-label="Toggle sidebar" onClick={() => (window.innerWidth < 900 ? setOpen(!open) : setCollapsed(!collapsed))}>☰</button>
        <div className="grow" />
        <span className={`live ${backendOnline ? 'up' : ''}`} title={backendOnline ? 'Backend API connected' : 'Backend API disconnected'}><i />{backendOnline ? 'Online' : 'Offline'}</span>
        <button className="icon-btn" aria-label="Toggle theme" onClick={() => setDark(!dark)}>{dark ? '☀' : '☾'}</button>
        <div className="who"><b>{me.name}</b><small>{me.role.replace('_', ' ')}</small></div>
      </header>
      <main className="content">
        <Suspense fallback={<div className="center-screen"><Spinner /></div>}>
        <Routes>
          <Route path="/" element={can('analytics.read') ? <Overview /> : <Navigate to={landing} replace />} />
          <Route
  path="/bank-verification"
  element={<BankVerification />}
/>
          <Route path="/users" element={<Users />} /><Route path="/users/:id" element={<UserDetail />} />
          <Route path="/games" element={<Games />} /><Route path="/predictions" element={<Predictions />} /><Route path="/bids" element={<Bids />} />
          <Route path="/markets" element={can('markets.read') ? <Markets /> : <Navigate to={landing} replace />} />
          <Route path="/points" element={<Points />} /><Route path="/coupons" element={<Coupons />} />
          <Route path="/subscriptions" element={<Subscriptions />} />
          <Route
  path="/push"
  element={can('notifications.write') ? <Push /> : <Navigate to={landing} replace />}
/>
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
  </div>;
}