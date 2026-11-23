import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ListRow, listDivider } from './ListRow';
import { Empty } from './Empty';
import { LoadMoreFooter } from './LoadMoreFooter';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { palette, radius, spacing, typography } from '../theme';

export type PickableEntity = {
  id: number;
  title: string;
  subtitle?: string;
};

export type PickerPage = {
  items: PickableEntity[];
  hasMore: boolean;
};

/** Sunucu tarafı arama + sayfalama: `q` boş olabilir, `page` 1'den başlar. */
export type PickerPageLoader = (params: { q: string; page: number }) => Promise<PickerPage>;

/**
 * Tam ekran, sunucu tarafı aramalı seçim modali. Liste bellekte tutulmaz;
 * her arama (`?q=`) ve sayfa (`?page=`) API'den istenir, uzun listeler sonsuz kaydırır.
 */
export function EntityPickerModal({
  visible,
  title,
  loadPage,
  onSelect,
  onClose,
  excludeIds,
  emptyLabel = 'Kayıt bulunamadı',
}: {
  visible: boolean;
  title: string;
  loadPage: PickerPageLoader;
  /** Seçilen kaydın id'si ve tüm bilgisi döner; üst bileşen etiketi saklayabilsin diye. */
  onSelect: (id: number, entity: PickableEntity) => void;
  onClose: () => void;
  /** Zaten seçilmiş kayıtlar listede gösterilmez. */
  excludeIds?: number[];
  emptyLabel?: string;
}) {
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 350);
  const [items, setItems] = useState<PickableEntity[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [moreError, setMoreError] = useState<string | null>(null);

  const loadPageRef = useRef(loadPage);
  loadPageRef.current = loadPage;
  const requestIdRef = useRef(0);
  const pageRef = useRef(1);
  const busyRef = useRef(false);

  // Modal her açıldığında aramayı sıfırla.
  useEffect(() => {
    if (visible) setQuery('');
  }, [visible]);

  const loadFirstPage = useCallback(async (q: string) => {
    const requestId = ++requestIdRef.current;
    busyRef.current = true;
    setLoading(true);
    setLoadingMore(false);
    setError(null);
    setMoreError(null);
    try {
      const res = await loadPageRef.current({ q, page: 1 });
      if (requestId !== requestIdRef.current) return;
      pageRef.current = 1;
      setItems(res.items);
      setHasMore(res.hasMore);
    } catch (e) {
      if (requestId !== requestIdRef.current) return;
      setItems([]);
      setHasMore(false);
      setError(e instanceof Error ? e.message : 'Liste yüklenemedi');
    } finally {
      if (requestId === requestIdRef.current) {
        busyRef.current = false;
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!visible) return;
    void loadFirstPage(debouncedQuery.trim());
  }, [visible, debouncedQuery, loadFirstPage]);

  const fetchMore = useCallback(
    async (isRetry: boolean) => {
      if (!hasMore || busyRef.current) return;
      if (moreError && !isRetry) return;
      const requestId = requestIdRef.current;
      busyRef.current = true;
      setLoadingMore(true);
      setMoreError(null);
      try {
        const nextPage = pageRef.current + 1;
        const res = await loadPageRef.current({ q: debouncedQuery.trim(), page: nextPage });
        if (requestId !== requestIdRef.current) return;
        pageRef.current = nextPage;
        setItems((prev) => {
          const seen = new Set(prev.map((it) => it.id));
          return [...prev, ...res.items.filter((it) => !seen.has(it.id))];
        });
        setHasMore(res.hasMore);
      } catch (e) {
        if (requestId !== requestIdRef.current) return;
        setMoreError(e instanceof Error ? e.message : 'Sonraki sayfa yüklenemedi');
      } finally {
        if (requestId === requestIdRef.current) {
          busyRef.current = false;
          setLoadingMore(false);
        }
      }
    },
    [hasMore, moreError, debouncedQuery],
  );

  const visibleItems = excludeIds && excludeIds.length > 0 ? items.filter((it) => !excludeIds.includes(it.id)) : items;
  // Arama kutusu ile debounce'lanmış sorgu farklıysa kullanıcı yazmaya devam ediyor demektir.
  const searching = loading || query.trim() !== debouncedQuery.trim();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => { /* no-op */ }}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Kapat">
              <Ionicons name="close" size={22} color={palette.textStrong} />
            </Pressable>
          </View>
          <View style={styles.searchRow}>
            <Ionicons name="search" size={18} color={palette.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Ara…"
              placeholderTextColor={palette.textSubtle}
              style={styles.searchInput}
              autoFocus
              autoCorrect={false}
              returnKeyType="search"
            />
            {searching ? <ActivityIndicator size="small" color={palette.brandGlow} /> : null}
          </View>
          {error ? (
            <Pressable onPress={() => void loadFirstPage(debouncedQuery.trim())} accessibilityRole="button">
              <Text style={styles.errorText}>{error} — Tekrar dene</Text>
            </Pressable>
          ) : null}
          {visibleItems.length === 0 && !searching && !error ? (
            <Empty title={emptyLabel} iconName="search-outline" />
          ) : (
            <FlatList
              style={styles.list}
              data={visibleItems}
              keyExtractor={(it) => String(it.id)}
              keyboardShouldPersistTaps="handled"
              onEndReached={() => void fetchMore(false)}
              onEndReachedThreshold={0.4}
              ItemSeparatorComponent={() => <View style={listDivider} />}
              renderItem={({ item }) => (
                <ListRow
                  title={item.title}
                  subtitle={item.subtitle}
                  onPress={() => {
                    onSelect(item.id, item);
                    onClose();
                  }}
                />
              )}
              ListFooterComponent={
                <LoadMoreFooter loading={loadingMore} error={moreError} onRetry={() => void fetchMore(true)} />
              }
            />
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(4, 8, 20, 0.7)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: palette.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl + spacing.md,
    borderTopWidth: 1,
    borderColor: palette.surfaceBorder,
    gap: spacing.md,
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    ...typography.subtitle,
    color: palette.textStrong,
    fontWeight: '700',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: palette.bgSoft,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
  },
  searchInput: { flex: 1, color: palette.textStrong, fontSize: 15, paddingVertical: 10 },
  list: { maxHeight: 420 },
  errorText: { ...typography.caption, color: palette.danger, fontWeight: '600' },
});
