import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';

type Loader<T> = (token: string, tenantId: number) => Promise<T>;

type State<T> = {
  data: T | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  reload: () => Promise<void>;
};

/**
 * Tipik fetch/refresh örüntüsünü tek yerden yöneten hook.
 * Tenant/token hazır olmadan istek atmaz; tenant değişirse yeniden yükler.
 */
export function useResource<T>(loader: Loader<T>, deps: unknown[] = []): State<T> {
  const { token, tenantId, ready } = useAuth();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    async (isRefresh: boolean) => {
      if (!token || !tenantId) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await loader(token, tenantId);
        setData(res);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Beklenmeyen hata');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [token, tenantId, ...deps],
  );

  useEffect(() => {
    if (!ready) return;
    void run(false);
  }, [run, ready]);

  const reload = useCallback(() => run(true), [run]);

  return { data, loading, refreshing, error, reload };
}
