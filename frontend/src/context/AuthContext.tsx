import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ApiError, apiRequest, AUTH_EXPIRED_EVENT } from '../services/api';
import type { AuthUser, UserRole } from '../types/auth';
import { AuthContext } from './useAuth';

// Auth is cookie-only: the backend sets an httpOnly `rudra_token` cookie on
// login/register and clears it on logout. The token in the JSON response body
// is deliberately ignored so it is never stored where page JS (or XSS) can
// read it. Session state is rehydrated from GET /auth/me.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiRequest<{ user: AuthUser }>('/auth/me');
      setUser(data.user);
    } catch (err) {
      // Only a definitive 401/403 means "logged out". On a network error keep
      // the current user so a brief outage doesn't bounce members to /login.
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setUser(null);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest<{ user: AuthUser }>('/auth/me')
      .then((data) => {
        if (active) setUser(data.user);
      })
      .catch(() => {
        // No valid cookie session (or backend down): stay logged out.
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    const onExpired = () => setUser(null);
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => {
      active = false;
      window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
    };
  }, []);

  const login = useCallback(async (identifier: string, password: string) => {
    const data = await apiRequest<{ user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(
    async (payload: {
      fullName: string;
      email: string;
      phone: string;
      dateOfBirth: string;
      password: string;
    }) => {
      const data = await apiRequest<{ user: AuthUser }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setUser(data.user);
      return data.user;
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session even if backend is unreachable
    }
    setUser(null);
  }, []);

  const hasRole = useCallback(
    (...roles: UserRole[]) => {
      if (!user) return false;
      return roles.includes(user.role);
    },
    [user],
  );

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser, hasRole }}>
      {children}
    </AuthContext.Provider>
  );
}
