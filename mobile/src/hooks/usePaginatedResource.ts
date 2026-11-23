import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { DEFAULT_PER_PAGE, paginationMeta, type Paginated } from '../api';

export type PageRequest = { page: number; perPage: number };

type PageLoader<T> = (token: string, tenantId: number, request: PageRequest) => Promise<Paginated<T>>;

type Options = {
  /** Sayfa başına kayıt (varsayılan 25, sunucu üst sınırı 100). */
  perPage?: number;
};

export type PaginatedState<T> = {
  items: T[];
  /** Sunucunun bildirdiği toplam kayıt sayısı (yoksa null). */
  total: number | null;
  /** İlk sayfa (veya filtre/arama değişimi sonrası) yükleniyor. */
  loading: boolean;
  /** Pull-to-refresh sürüyor. */
  refreshing: boolean;
  /** Sonraki sayfa yükleniyor (liste altı gösterge için). */
  loadingMore: boolean;
  hasMore: boolean;
  error: string | null;
  loadMoreError: string | null;
  /** Sonraki sayfayı yükler. Önceki deneme hata verdiyse otomatik tekrar etmez (`retryLoadMore` kullanın). */
  loadMore: () => Promise<void>;
  retryLoadMore: () => Promise<void>;
  reload: () => Promise<void>;
};

function mergeById<T extends { id: number }>(current: T[], incoming: T[]): T[] {
  const seen = new Set(current.map((item) => item.id));
  const fresh = incoming.filter((item) => !seen.has(item.id));
  return fresh.length === 0 ? current : [...current, ...fresh];
}

/**
 * `useResource`'un sayfalı karşılığı. İlk sayfayı yükler, `loadMore` ile sonraki sayfaları ekler.
 *
 * - `deps` değişirse (arama/filtre/tenant) liste temizlenir ve 1. sayfadan yüklenir; `reload` ise
 *   mevcut listeyi koruyup (pull-to-refresh) 1. sayfaya döner.
 * - Eski isteklerin geç dönen yanıtları yok sayılır (yarış durumu koruması).
 * - Sonraki sayfa gelirken `id` bazlı tekilleştirme yapılır (araya kayıt eklenmesi → çift satır olmasın).
 */
export function usePaginatedResource<T extends { id: number }>(
  loader: PageLoader<T>,
  deps: unknown[] = [],
  options: Options = {},
): PaginatedState<T> {
  const { token, tenantId, ready } = useAuth();
  const perPage = options.perPage ?? DEFAULT_PER_PAGE;

  const [items, setItems] = useState<T[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);

  const requestIdRef = useRef(0);
  const pageRef = useRef(1);
  const busyRef = useRef(false);
  const loadMoreErrorRef = useRef<string | null>(null);
  loadMoreErrorRef.current = loadMoreError;
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const runFirstPage = useCallback(
    async (isRefresh: boolean) => {
      if (!token || !tenantId) return;
      const requestId = ++requestIdRef.current;
      busyRef.current = true;
      if (isRefresh) {
        setRefreshing(true);
      } else {
        // Filtre/arama değişti: önceki sonuçları gösterme, baştan yükle.
        setLoading(true);
        setItems([]);
        setHasMore(false);
      }
      setError(null);
      setLoadMoreError(null);
      setLoadingMore(false);
      try {
        const res = await loaderRef.current(token, tenantId, { page: 1, perPage });
        if (requestId !== requestIdRef.current) return;
        const meta = paginationMeta(res);
        pageRef.current = meta.currentPage;
        setItems(res.data ?? []);
        setTotal(meta.total);
        setHasMore(meta.currentPage < meta.lastPage);
      } catch (e) {
        if (requestId !== requestIdRef.current) return;
        setError(e instanceof Error ? e.message : 'Beklenmeyen hata');
      } finally {
        if (requestId === requestIdRef.current) {
          busyRef.current = false;
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [token, tenantId, perPage, ...deps],
  );

  useEffect(() => {
    if (!ready) return;
    void runFirstPage(false);
  }, [runFirstPage, ready]);

  const fetchMore = useCallback(
    async (isRetry: boolean) => {
      if (!token || !tenantId || !hasMore || busyRef.current) return;
      if (loadMoreErrorRef.current && !isRetry) return;
      const requestId = requestIdRef.current;
      busyRef.current = true;
      setLoadingMore(true);
      setLoadMoreError(null);
      try {
        const res = await loaderRef.current(token, tenantId, { page: pageRef.current + 1, perPage });
        if (requestId !== requestIdRef.current) return;
        const meta = paginationMeta(res);
        pageRef.current = meta.currentPage;
        setItems((prev) => mergeById(prev, res.data ?? []));
        if (meta.total !== null) setTotal(meta.total);
        setHasMore(meta.currentPage < meta.lastPage);
      } catch (e) {
        if (requestId !== requestIdRef.current) return;
        setLoadMoreError(e instanceof Error ? e.message : 'Sonraki sayfa yüklenemedi');
      } finally {
        if (requestId === requestIdRef.current) {
          busyRef.current = false;
          setLoadingMore(false);
        }
      }
    },
    [token, tenantId, hasMore, perPage],
  );

  const loadMore = useCallback(() => fetchMore(false), [fetchMore]);
  const retryLoadMore = useCallback(() => fetchMore(true), [fetchMore]);

  const reload = useCallback(() => runFirstPage(true), [runFirstPage]);

  return { items, total, loading, refreshing, loadingMore, hasMore, error, loadMoreError, loadMore, retryLoadMore, reload };
}
