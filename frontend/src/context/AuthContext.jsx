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
    // Not on register/login pages: closing the camera or file picker also fires 'focus', and a refresh
    // in the middle of filling a form could send the visitor away.
    const onFocus = () => { if (!/^\/(register|login)/.test(window.location.pathname)) refresh(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refresh]);

  const login = async (identifier, password) => { const { user } = await api('/auth/login', { method: 'POST', body: { identifier, password } }); setUser(user); return user; };
  const logout = async () => { try { await api('/auth/logout', { method: 'POST' }); } finally { setUser(null); } };

  return <Ctx.Provider value={{ user, loading, login, logout, refresh }}>{children}</Ctx.Provider>;
}
