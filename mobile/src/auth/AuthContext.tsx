import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as Notifications from 'expo-notifications';
import {
  apiFetch,
  fetchMe,
  fetchPermissions,
  loginRequest,
  logoutRequest,
  type AuthResponse,
  type Tenant,
  type User,
} from '../api';
import { getTenantId, getToken, saveTenantId, saveToken } from '../storage';

type AuthState = {
  ready: boolean;
  token: string | null;
  user: User | null;
  tenants: Tenant[];
  tenantId: number | null;
  permissions: Set<string>;
  error: string | null;
  busy: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  selectTenant: (id: number) => Promise<void>;
  refreshProfile: () => Promise<void>;
  hasPermission: (perm: string) => boolean;
  clearError: () => void;
};

const Ctx = createContext<AuthState | null>(null);

/** Bütün ekranlarda erişilecek auth + tenant + yetki state'i. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [tenantId, setTenantId] = useState<number | null>(null);
  const [permissions, setPermissions] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const registerPush = useCallback(async (authToken: string, tid: number | null) => {
    try {
      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== 'granted') return;
      const expo = await Notifications.getExpoPushTokenAsync();
      await apiFetch('/v1/push-tokens', {
        method: 'POST',
        token: authToken,
        tenantId: tid,
        body: JSON.stringify({ token: expo.data, tenant_id: tid }),
      });
    } catch {
      /* Push opsiyonel, sessizce yut. */
    }
  }, []);

  const loadPermissions = useCallback(async (authToken: string, tid: number | null) => {
    if (!authToken || !tid) {
      setPermissions(new Set());
      return;
    }
    try {
      const list = await fetchPermissions(authToken, tid);
      setPermissions(new Set(list));
    } catch {
      setPermissions(new Set());
    }
  }, []);

  const hydrate = useCallback(async () => {
    const t = await getToken();
    const tid = await getTenantId();
    if (!t) {
      setReady(true);
      return;
    }
    try {
      const me = await fetchMe(t);
      setToken(t);
      setUser(me.user);
      setTenants(me.tenants ?? []);
      const chosen = tid && me.tenants?.some((x) => x.id === tid) ? tid : (me.tenants?.[0]?.id ?? null);
      setTenantId(chosen);
      if (chosen !== tid) {
        await saveTenantId(chosen);
      }
      if (chosen) {
        await loadPermissions(t, chosen);
      }
    } catch {
      await saveToken(null);
      await saveTenantId(null);
    } finally {
      setReady(true);
    }
  }, [loadPermissions]);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const applyAuth = useCallback(
    async (res: AuthResponse) => {
      await saveToken(res.token);
      setToken(res.token);
      setUser(res.user);
      setTenants(res.tenants ?? []);
      const first = res.tenants?.[0]?.id ?? null;
      if (first) {
        await saveTenantId(first);
        setTenantId(first);
        await loadPermissions(res.token, first);
        void registerPush(res.token, first);
      } else {
        setTenantId(null);
        setPermissions(new Set());
      }
    },
    [loadPermissions, registerPush],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      setBusy(true);
      setError(null);
      try {
        const res = await loginRequest(email.trim(), password);
        await applyAuth(res);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Giriş başarısız');
        throw e;
      } finally {
        setBusy(false);
      }
    },
    [applyAuth],
  );

  const logout = useCallback(async () => {
    if (token) {
      try {
        await logoutRequest(token);
      } catch {
        /* ignore */
      }
    }
    await saveToken(null);
    await saveTenantId(null);
    setToken(null);
    setUser(null);
    setTenants([]);
    setTenantId(null);
    setPermissions(new Set());
    setError(null);
  }, [token]);

  const selectTenant = useCallback(
    async (id: number) => {
      await saveTenantId(id);
      setTenantId(id);
      if (token) {
        void loadPermissions(token, id);
        void registerPush(token, id);
      }
    },
    [token, loadPermissions, registerPush],
  );

  const refreshProfile = useCallback(async () => {
    if (!token) return;
    try {
      const me = await fetchMe(token);
      setUser(me.user);
      setTenants(me.tenants ?? []);
      if (tenantId) await loadPermissions(token, tenantId);
    } catch {
      /* ignore */
    }
  }, [token, tenantId, loadPermissions]);

  const hasPermission = useCallback(
    (perm: string) => {
      if (user?.is_super_admin) return true;
      return permissions.has(perm);
    },
    [user, permissions],
  );

  const value = useMemo<AuthState>(
    () => ({
      ready,
      token,
      user,
      tenants,
      tenantId,
      permissions,
      error,
      busy,
      login,
      logout,
      selectTenant,
      refreshProfile,
      hasPermission,
      clearError: () => setError(null),
    }),
    [ready, token, user, tenants, tenantId, permissions, error, busy, login, logout, selectTenant, refreshProfile, hasPermission],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
