import { useCallback } from 'react';
import { useAuth } from '../auth/AuthContext';
import { listContacts, listVehicles, paginationMeta, type Paginated } from '../api';
import type { PickerPageLoader } from '../components/EntityPickerModal';

const PICKER_PAGE_SIZE = 25;

function toPage<T>(res: Paginated<T>, map: (row: T) => { id: number; title: string; subtitle?: string }) {
  const { currentPage, lastPage } = paginationMeta(res);
  return { items: (res.data ?? []).map(map), hasMore: currentPage < lastPage };
}

/** `EntityPickerModal` için cari arama yükleyicisi (sunucu tarafı `?q=` + sayfalama). */
export function useContactPickerLoader(): PickerPageLoader {
  const { token, tenantId } = useAuth();
  return useCallback(
    async ({ q, page }) => {
      if (!token || !tenantId) return { items: [], hasMore: false };
      const res = await listContacts(token, tenantId, { q, page, perPage: PICKER_PAGE_SIZE });
      return toPage(res, (c) => ({ id: c.id, title: c.name, subtitle: [c.phone, c.email].filter(Boolean).join(' · ') || undefined }));
    },
    [token, tenantId],
  );
}

/** `EntityPickerModal` için araç arama yükleyicisi; `status` verilirse sunucuda filtrelenir (örn. `in_stock`). */
export function useVehiclePickerLoader(options: { status?: string } = {}): PickerPageLoader {
  const { token, tenantId } = useAuth();
  const { status } = options;
  return useCallback(
    async ({ q, page }) => {
      if (!token || !tenantId) return { items: [], hasMore: false };
      const res = await listVehicles(token, tenantId, { q, page, perPage: PICKER_PAGE_SIZE, filters: { status } });
      return toPage(res, (v) => ({ id: v.id, title: v.plate, subtitle: [v.brand, v.model].filter(Boolean).join(' ') || undefined }));
    },
    [token, tenantId, status],
  );
}
