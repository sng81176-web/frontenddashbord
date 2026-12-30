import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { io } from 'socket.io-client';
import api, { SOCKET_URL, getPortalScopeFromPath, getPortalKeys } from '../services/api';

const AuthContext = createContext(null);

const SUPER_EMAIL = 'admin@aruhomesolutions.com';

const isSuperUserObj = (u) =>
  u?.role === 'SUPER_ADMIN' ||
  u?.email?.toLowerCase() === SUPER_EMAIL ||
  u?.employeeId === 'EMP001';

export const getPortalScopeForRole = (role = '', isAdminPanelEnabled = false) => {
  const r = String(role || '').toUpperCase();
  if (r === 'SUPER_ADMIN') return 'super';
  if (r === 'ADMIN' || r.includes('ADMIN') || (isAdminPanelEnabled && r !== 'EMPLOYEE')) return 'admin';
  return 'staff';
};

export const getActivePortalKeys = (pathname = typeof window !== 'undefined' ? window.location.pathname : '') => {
  const scope = getPortalScopeFromPath(pathname);
  return getPortalKeys(scope);
};

const isUserAllowedForScope = (u, scope) => {
  if (!u || !u._id) return false;
  const isSuper = isSuperUserObj(u);
  const r = String(u.role || 'EMPLOYEE').toUpperCase();
  if (scope === 'super') return isSuper;
  if (scope === 'admin') {
    return isSuper || (r !== 'EMPLOYEE' && u.isAdminPanelEnabled === true);
  }
  if (scope === 'staff') {
    return !isSuper;
  }
  return false;
};

const readTabOrLocal = (key) => {
  if (typeof sessionStorage !== 'undefined') {
    const s = sessionStorage.getItem(key);
    if (s) return s;
  }
  return localStorage.getItem(key);
};

const isTabSessionKey = (key) =>
  typeof sessionStorage !== 'undefined' && Boolean(sessionStorage.getItem(key));

const isAdminLoginPath = (pathname = '') =>
  pathname === '/admin/login' ||
  pathname === '/designer/login' ||
  pathname === '/supervisor/login' ||
  pathname === '/sales/login';

const resolvePortalSessionKeys = (pathname) => {
  const primary = getActivePortalKeys(pathname);
  if (isTabSessionKey(primary.tokenKey)) {
    return { ...primary, tabIsolated: true };
  }
  if (primary.scope === 'admin') {
    if (isAdminLoginPath(pathname)) {
      return { ...primary, tabIsolated: false };
    }
    const isSuperTab =
      typeof sessionStorage !== 'undefined' &&
      sessionStorage.getItem('ems_super_tab') === '1';
    const superKeys = getPortalKeys('super');
    const superToken = localStorage.getItem(superKeys.tokenKey);
    if (isSuperTab && superToken && superToken !== 'dev-preview-token') {
      return { ...superKeys, scope: 'admin', tabIsolated: false };
    }
  }
  const primaryToken = localStorage.getItem(primary.tokenKey);
  if (primaryToken && primaryToken !== 'dev-preview-token') {
    return { ...primary, tabIsolated: false };
  }
  if (primary.scope === 'admin') {
    const superKeys = getPortalKeys('super');
    const superToken = localStorage.getItem(superKeys.tokenKey);
    if (superToken && superToken !== 'dev-preview-token') {
      return { ...superKeys, scope: 'admin', tabIsolated: false };
    }
  }
  return { ...primary, tabIsolated: false };
};

const getStoredToken = (pathname) => {
  const { scope, tokenKey, userKey, tabIsolated } = resolvePortalSessionKeys(pathname);
  const token = tabIsolated ? sessionStorage.getItem(tokenKey) : localStorage.getItem(tokenKey);
  if (!token || token === 'dev-preview-token') {
    if (token === 'dev-preview-token') {
      localStorage.removeItem(tokenKey);
      localStorage.removeItem(userKey);
    }
    return null;
  }
  try {
    const rawUser = tabIsolated ? sessionStorage.getItem(userKey) : localStorage.getItem(userKey);
    const storedUser = JSON.parse(rawUser || 'null');
    if (storedUser && !isUserAllowedForScope(storedUser, scope)) {
      return null;
    }
  } catch {
    return null;
  }
  return token;
};

const getStoredUser = (pathname) => {
  const { scope, tokenKey, userKey, tabIsolated } = resolvePortalSessionKeys(pathname);
  if (!tabIsolated && localStorage.getItem(tokenKey) === 'dev-preview-token') return null;
  try {
    const stored = tabIsolated ? sessionStorage.getItem(userKey) : localStorage.getItem(userKey);
    if (!stored) return null;
    const parsed = JSON.parse(stored);
    return isUserAllowedForScope(parsed, scope) ? parsed : null;
  } catch {
    return null;
  }
};

export function AuthProvider({ children }) {
  const location = useLocation();
  const currentPath = location.pathname;

  const [token, setToken] = useState(() => getStoredToken(typeof window !== 'undefined' ? window.location.pathname : ''));
  const [user, setUser]   = useState(() => getStoredUser(typeof window !== 'undefined' ? window.location.pathname : ''));
  const [loading, setLoading] = useState(() => !!getStoredToken(typeof window !== 'undefined' ? window.location.pathname : ''));

  // Sync state whenever portal path changes (e.g. navigation from /admin to /super-admin or vice-versa)
  useEffect(() => {
    const portalToken = getStoredToken(currentPath);
    const portalUser = getStoredUser(currentPath);
    setToken(portalToken);
    setUser(portalUser);
  }, [currentPath]);

  // Guard against double-invocation in React StrictMode (dev)
  const sessionRestored = useRef(false);

  // Verify session freshness with backend on mount
  useEffect(() => {
    if (sessionRestored.current) return;
    sessionRestored.current = true;

    const verifySession = async () => {
      const targetPath = typeof window !== 'undefined' ? window.location.pathname : '';
      const storedToken = getStoredToken(targetPath);
      if (!storedToken) {
        setLoading(false);
        return;
      }

      try {
        const meRes = await api.get('/auth/me');
        const freshUser = meRes.data?.user || meRes.data;
        if (freshUser) {
          const isSuper = isSuperUserObj(freshUser);
          const effectiveRole = isSuper ? 'SUPER_ADMIN' : (freshUser.role || 'EMPLOYEE').toUpperCase();
          const normalized = {
            ...freshUser,
            role: effectiveRole,
            isAdminPanelEnabled: isSuper ? true : (effectiveRole === 'EMPLOYEE' ? false : freshUser.isAdminPanelEnabled === true),
          };
          const { scope, userKey, tokenKey, tabIsolated } = resolvePortalSessionKeys(targetPath);
          if (isUserAllowedForScope(normalized, scope)) {
            const targetStore = tabIsolated ? sessionStorage : localStorage;
            targetStore.setItem(userKey, JSON.stringify(normalized));
            const latestToken = targetStore.getItem(tokenKey);
            if (latestToken) setToken(latestToken);
            setUser(normalized);
          } else {
            setToken(null);
            setUser(null);
          }
        }
      } catch (err) {
        // Clear session ONLY on 401 after refresh fails (never wipe session on 403 or network error)
        if (err.response?.status === 401) {
          const { tokenKey, refreshKey, userKey, tabIsolated } = resolvePortalSessionKeys(targetPath);
          const targetStore = tabIsolated ? sessionStorage : localStorage;
          targetStore.removeItem(tokenKey);
          targetStore.removeItem(refreshKey);
          targetStore.removeItem(userKey);
          setToken(null);
          setUser(null);
        }
      } finally {
        setLoading(false);
      }
    };

    verifySession();
  }, []);

  const login = async (email, password, portalScope = null) => {
    const targetPath = portalScope || (typeof window !== 'undefined' ? window.location.pathname : '');
    const isAdminLoginScreen = targetPath === '/admin/login' || targetPath.startsWith('/admin/');

    const res = await api.post('/auth/login', { email, password });
    const { token: newToken, refreshToken: newRefreshToken, user: newUser } = res.data;
    const isSuper = isSuperUserObj(newUser);
    const effectiveRole = isSuper ? 'SUPER_ADMIN' : (newUser?.role || 'EMPLOYEE').toUpperCase();
    const normalizedUser = {
      ...newUser,
      role: effectiveRole,
      isAdminPanelEnabled: isSuper
        ? true
        : effectiveRole === 'EMPLOYEE'
        ? false
        : newUser?.isAdminPanelEnabled === true,
    };

    if (normalizedUser.status !== 'ACTIVE') {
      throw new Error('Your account has not been authorized by Super Admin. Please contact Super Admin.');
    }

    // Admin Login screen strictly admits authorized ADMIN or SUPER_ADMIN accounts
    if (isAdminLoginScreen && effectiveRole === 'EMPLOYEE') {
      throw new Error('Employee accounts cannot log in to Admin Portal. Please use /login for your Employee Workspace.');
    }

    if ((effectiveRole === 'ADMIN' || effectiveRole.includes('ADMIN')) && effectiveRole !== 'SUPER_ADMIN') {
      if (normalizedUser.isAdminPanelEnabled !== true) {
        throw new Error('Your Admin Panel access has not been enabled by Super Admin.');
      }
    }

    // Store credentials strictly inside the scope that matches the user's actual role
    // so an employee/admin can NEVER be written into ems_super_token.
    const roleScope = getPortalScopeForRole(effectiveRole, normalizedUser.isAdminPanelEnabled);
    const { tokenKey, refreshKey, userKey } = getPortalKeys(roleScope);

    // Isolate non-Super-Admin / invite-link logins in tab-scoped sessionStorage when
    // another session (like Super Admin) already exists in this browser, so Super Admin
    // is never logged out and the invite tab never leaks Super Admin permissions.
    const hasInviteParam =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).has('invite');
    const hasOtherBrowserSession =
      Boolean(localStorage.getItem('ems_super_token')) ||
      Boolean(localStorage.getItem('ems_admin_token'));
    const useTabSession =
      roleScope !== 'super' &&
      typeof sessionStorage !== 'undefined' &&
      (hasInviteParam || hasOtherBrowserSession);

    const targetStore = useTabSession ? sessionStorage : localStorage;
    targetStore.setItem(tokenKey, newToken);
    if (newRefreshToken) {
      targetStore.setItem(refreshKey, newRefreshToken);
    }
    targetStore.setItem(userKey, JSON.stringify(normalizedUser));

    if (roleScope === 'super' && typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem('ems_super_tab', '1');
      sessionStorage.removeItem('ems_admin_token');
      sessionStorage.removeItem('ems_admin_refresh_token');
      sessionStorage.removeItem('ems_admin_user');
      localStorage.removeItem('ems_admin_token');
      localStorage.removeItem('ems_admin_refresh_token');
      localStorage.removeItem('ems_admin_user');
    } else if (useTabSession && typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem('ems_super_tab');
    }

    if (!useTabSession) {
      // Clear stale cross-portal legacy keys so old Super Admin ems_token never leaks
      localStorage.removeItem('ems_token');
      localStorage.removeItem('ems_user');
    }

    setToken(newToken);
    setUser(normalizedUser);
    return normalizedUser;
  };

  const logout = (redirectPath) => {
    if (import.meta.env.DEV && typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem('dev_logged_out', '1');
    }
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';
    const activeKeys = getActivePortalKeys(currentPath);
    const resolvedKeys = resolvePortalSessionKeys(currentPath);

    const rt = readTabOrLocal(resolvedKeys.refreshKey) || readTabOrLocal(activeKeys.refreshKey);
    if (rt) {
      api.post('/auth/logout', { refreshToken: rt }).catch(() => {});
    }

    if (resolvedKeys.tabIsolated) {
      sessionStorage.removeItem(activeKeys.tokenKey);
      sessionStorage.removeItem(activeKeys.refreshKey);
      sessionStorage.removeItem(activeKeys.userKey);
      sessionStorage.removeItem(resolvedKeys.tokenKey);
      sessionStorage.removeItem(resolvedKeys.refreshKey);
      sessionStorage.removeItem(resolvedKeys.userKey);
    } else {
      localStorage.removeItem(activeKeys.tokenKey);
      localStorage.removeItem(activeKeys.refreshKey);
      localStorage.removeItem(activeKeys.userKey);
      localStorage.removeItem(resolvedKeys.tokenKey);
      localStorage.removeItem(resolvedKeys.refreshKey);
      localStorage.removeItem(resolvedKeys.userKey);

      if (activeKeys.scope === 'super' || resolvedKeys.tokenKey === 'ems_super_token') {
        localStorage.removeItem('ems_token');
        localStorage.removeItem('ems_user');
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.removeItem('ems_super_tab');
        }
      }
    }

    setToken(null);
    setUser(null);
    window.location.href = redirectPath || activeKeys.loginPath;
  };

  const resendVerification = async () => {
    const res = await api.post('/auth/resend-verification');
    return res.data;
  };

  const refreshUser = useCallback(async (pathOverride) => {
    const targetPath = pathOverride || (typeof window !== 'undefined' ? window.location.pathname : '');
    const storedToken = getStoredToken(targetPath);
    if (!storedToken) return null;
    try {
      const meRes = await api.get('/auth/me');
      const freshUser = meRes.data?.user || meRes.data;
      if (freshUser) {
        const isSuperEmail =
          freshUser.email?.toLowerCase() === 'alterakitcheninteriorr@gmail.com';
        const effectiveRole = isSuperEmail ? 'SUPER_ADMIN' : (freshUser.role || 'EMPLOYEE');
        const normalized = { ...freshUser, role: effectiveRole };
        const { userKey, tabIsolated } = resolvePortalSessionKeys(targetPath);
        const targetStore = tabIsolated ? sessionStorage : localStorage;
        targetStore.setItem(userKey, JSON.stringify(normalized));
        setUser(normalized);
        return normalized;
      }
    } catch {
      // ignore
    }
    return null;
  }, []);

  const lastFocusSyncRef = useRef(0);

  // Sync React state if api interceptor expires the session after refresh failure
  useEffect(() => {
    const handleSessionExpired = (e) => {
      const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';
      const { scope } = getActivePortalKeys(currentPath);
      if (e?.detail?.scope === scope || (e?.detail?.isAdmin && scope === 'admin')) {
        setToken(null);
        setUser(null);
      }
    };
    window.addEventListener('ems_session_expired', handleSessionExpired);
    return () => window.removeEventListener('ems_session_expired', handleSessionExpired);
  }, []);

  // Real-time synchronization of permissions from Super Admin
  useEffect(() => {
    if (!user?._id) return;

    let socket;
    try {
      socket = io(SOCKET_URL, {
        autoConnect: true,
        transports: ['polling', 'websocket'],
        upgrade: true,
        reconnection: true,
        reconnectionDelay: 2000,
        reconnectionDelayMax: 15000,
        reconnectionAttempts: 10,
        timeout: 10000,
      });
      socket.on('connect_error', (err) => {
        console.warn('AuthContext socket connection error:', err?.message);
      });
      socket.on('employee_permissions_updated', (data) => {
        if (data && (data.employeeId === user._id || data.employee?._id === user._id)) {
          refreshUser();
        }
      });
      socket.on('employee_updated', (data) => {
        if (data && (data.employee?._id === user._id || data.userId === user._id)) {
          refreshUser();
        }
      });
    } catch (err) {
      console.warn('AuthContext socket sync warning:', err);
    }

    // Tab focus check: throttled (min 30s interval) to avoid burst /auth/me polling
    const handleFocus = () => {
      const now = Date.now();
      if (now - lastFocusSyncRef.current > 30000) {
        lastFocusSyncRef.current = now;
        refreshUser();
      }
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      if (socket) {
        socket.removeAllListeners();
        socket.disconnect();
      }
      window.removeEventListener('focus', handleFocus);
    };
  }, [user?._id, refreshUser]);

  const isSuperAdmin =
    user?.role === 'SUPER_ADMIN' ||
    user?.email?.toLowerCase() === 'alterakitcheninteriorr@gmail.com' ||
    user?.employeeId === 'EMP001';

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: !!user,
        isAdmin: isSuperAdmin || user?.role === 'ADMIN',
        isSuperAdmin,
        login,
        logout,
        refreshUser,
        resendVerification,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
