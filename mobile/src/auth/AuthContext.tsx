import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as Notifications from 'expo-notifications';
import {
  apiFetch,
  fetchMe,
  fetchPermissions,
  loginRequest,
  logoutRequest,
  setUnauthorizedHandler,
  type AuthResponse,
  type Tenant,
  type TermsStatus,
  type User,
} from '../api';
import { acceptTerms as acceptTermsRequest, deleteMyAccount } from '../accountApi';
import { ApiError, SESSION_EXPIRED_MESSAGE } from '../errors';
import { setSentryUser } from '../observability/sentry';
import { getTenantId, getToken, saveTenantId, saveToken } from '../storage';

type AuthState = {
  ready: boolean;
  token: string | null;
  user: User | null;
  tenants: Tenant[];
  tenantId: number | null;
  permissions: Set<string>;
  /** Kullanım koşulları kabul durumu (null: henüz bilinmiyor / oturum yok). */
  terms: TermsStatus | null;
  error: string | null;
  /** Açılışta oturum doğrulanamadıysa (ağ/sunucu) mesaj; token saklı kalır, "Tekrar dene" ile yeniden denenir. */
  bootError: string | null;
  busy: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  retryBoot: () => Promise<void>;
  acceptTerms: () => Promise<void>;
  deleteAccount: (password: string, confirmTenantDeletion: boolean) => Promise<void>;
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
  const [terms, setTerms] = useState<TermsStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /** Yerel oturumu sunucuya istek atmadan temizler (401 / hesap silme sonrası). */
  const clearSession = useCallback(async (notice: string | null = null) => {
    await saveToken(null);
    await saveTenantId(null);
    setSentryUser(null);
    setToken(null);
    setUser(null);
    setTenants([]);
    setTenantId(null);
    setPermissions(new Set());
    setTerms(null);
    setBootError(null);
    setError(notice);
  }, []);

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
      setSentryUser(me.user.id);
      setTenants(me.tenants ?? []);
      setTerms(me.terms ?? null);
      setBootError(null);
      const chosen = tid && me.tenants?.some((x) => x.id === tid) ? tid : (me.tenants?.[0]?.id ?? null);
      setTenantId(chosen);
      if (chosen !== tid) {
        await saveTenantId(chosen);
      }
      if (chosen) {
        await loadPermissions(t, chosen);
      }
    } catch (e) {
      if (e instanceof ApiError && e.retryable) {
        // Geçici ağ/sunucu sorunu: oturumu SİLME; kullanıcıya tekrar dene seçeneği sun.
        setBootError(e.message);
      } else {
        await saveToken(null);
        await saveTenantId(null);
      }
    } finally {
      setReady(true);
    }
  }, [loadPermissions]);

  const retryBoot = useCallback(async () => {
    setReady(false);
    await hydrate();
  }, [hydrate]);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const applyAuth = useCallback(
    async (res: AuthResponse) => {
      await saveToken(res.token);
      setToken(res.token);
      setUser(res.user);
      setSentryUser(res.user.id);
      setTenants(res.tenants ?? []);
      setTerms(res.terms ?? null);
      setBootError(null);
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
    await clearSession(null);
  }, [token, clearSession]);

  const acceptTerms = useCallback(async () => {
    if (!token || !terms) return;
    const res = await acceptTermsRequest(token, terms.current_version);
    setTerms(res.terms);
  }, [token, terms]);

  const deleteAccount = useCallback(
    async (password: string, confirmTenantDeletion: boolean) => {
      if (!token) return;
      await deleteMyAccount(token, { password, confirm_tenant_deletion: confirmTenantDeletion });
      await clearSession(null);
    },
    [token, clearSession],
  );

  // Herhangi bir uç 401 dönerse (token iptal / süresi dolmuş): otomatik çıkış → giriş ekranı.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      void clearSession(SESSION_EXPIRED_MESSAGE);
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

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
      if (me.terms) setTerms(me.terms);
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
      terms,
      error,
      bootError,
      busy,
      login,
      logout,
      retryBoot,
      acceptTerms,
      deleteAccount,
      selectTenant,
      refreshProfile,
      hasPermission,
      clearError: () => setError(null),
    }),
    [
      ready, token, user, tenants, tenantId, permissions, terms, error, bootError, busy,
      login, logout, retryBoot, acceptTerms, deleteAccount, selectTenant, refreshProfile, hasPermission,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
