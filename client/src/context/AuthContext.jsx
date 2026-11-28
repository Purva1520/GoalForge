import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setUnauthorizedHandler } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | authenticated | anonymous

  useEffect(() => {
    let cancelled = false;
    api.auth
      .me()
      .then(({ user }) => !cancelled && (setUser(user), setStatus('authenticated')))
      .catch(() => !cancelled && setStatus('anonymous'));
    setUnauthorizedHandler(() => {
      setUser(null);
      setStatus('anonymous');
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (body) => {
    const { user } = await api.auth.login(body);
    setUser(user);
    setStatus('authenticated');
    return user;
  }, []);

  const register = useCallback(async (body) => {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const { user } = await api.auth.register({ ...body, timezone });
    setUser(user);
    setStatus('authenticated');
    return user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.auth.logout();
    } finally {
      setUser(null);
      setStatus('anonymous');
    }
  }, []);

  const updateProfile = useCallback(async (body) => {
    const { user } = await api.auth.updateMe(body);
    setUser(user);
    return user;
  }, []);

  const value = useMemo(
    () => ({ user, status, login, register, logout, updateProfile, setUser }),
    [user, status, login, register, logout, updateProfile],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
