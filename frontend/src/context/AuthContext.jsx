import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from '../lib/api.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try { setUser((await api('/auth/me')).user); } catch { setUser(null); }
    setLoading(false);
  }, []);
  useEffect(() => {
    refresh();
    // login/logout in another tab is picked up when this tab is opened again
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [refresh]);

  const login = async (identifier, password) => { const { user } = await api('/auth/login', { method: 'POST', body: { identifier, password } }); setUser(user); return user; };
  const logout = async () => { await api('/auth/logout', { method: 'POST' }); setUser(null); };

  return <Ctx.Provider value={{ user, loading, login, logout, refresh }}>{children}</Ctx.Provider>;
}
