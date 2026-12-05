import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { api, connectLive, login as apiLogin, logout as apiLogout, tokens } from './api';

export type Me = { id: number; name: string; email: string; role: string; permissions: string[]; mustChangePassword: boolean };
type Ctx = { me: Me | null; ready: boolean; live: boolean; can: (p: string) => boolean; signIn: (e: string, p: string) => Promise<void>; signOut: () => Promise<void>; reloadMe: () => Promise<void> };
const C = createContext<Ctx>(null as any);
export const useAuth = () => useContext(C);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  const [live, setLive] = useState(false);

const reloadMe = useCallback(async () => {
  if (!tokens.get()) {
    setMe(null);
    return;
  }

  try {
    setMe(await api.get<Me>('/auth/me'));
  } catch {
    setMe(null);
  }
}, []);
  useEffect(() => { reloadMe().finally(() => setReady(true)); }, [reloadMe]);
  useEffect(() => { const h = () => setMe(null); window.addEventListener('auth:expired', h); return () => window.removeEventListener('auth:expired', h); }, []);

  // realtime: one socket for the whole app; pages refetch on the 'live' window event
  useEffect(() => {
    if (!me || me.mustChangePassword) return;
    return connectLive(() => window.dispatchEvent(new Event('live')), setLive);
  }, [me?.id, me?.mustChangePassword]); // eslint-disable-line react-hooks/exhaustive-deps

  const value: Ctx = {
    me, ready, live,
    can: (p) => !!me && (me.permissions.includes('*') || me.permissions.includes(p)),
    signIn: async (email, pw) => { await apiLogin(email, pw); await reloadMe(); },
    signOut: async () => { await apiLogout(); setMe(null); setLive(false); },
    reloadMe,
  };
  return <C.Provider value={value}>{children}</C.Provider>;
}
