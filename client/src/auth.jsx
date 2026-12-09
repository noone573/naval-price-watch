import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from './api.js';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined);
  const [meta, setMeta] = useState(null);
  const [bootError, setBootError] = useState(null);
  const refresh = useCallback(async () => {
    try { const [{ user: u }, m] = await Promise.all([api.get('/auth/me'), api.get('/public/meta')]); setUser(u); setMeta(m); setBootError(null); }
    catch (e) { setUser(null); setBootError(e); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => { const h = () => setUser(null); window.addEventListener('npw:unauthorized', h); return () => window.removeEventListener('npw:unauthorized', h); }, []);
  const logout = useCallback(async () => { try { await api.post('/auth/logout'); } finally { setUser(null); } }, []);
  const refreshMeta = useCallback(async () => setMeta(await api.get('/public/meta')), []);
  return <AuthCtx.Provider value={{ user, setUser, refresh, logout, meta, refreshMeta, bootError }}>{children}</AuthCtx.Provider>;
}
