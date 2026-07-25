import { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ListRow, listDivider } from './ListRow';
import { Empty } from './Empty';
import { palette, radius, spacing, typography } from '../theme';

export type PickableEntity = {
  id: number;
  title: string;
  subtitle?: string;
};

/**
 * Tam ekran, aramalı seçim modali. Uzun olabilecek listeler için
 * (araç, cari) — ChipSelect'in yerini alır.
 */
export function EntityPickerModal({
  visible,
  title,
  items,
  onSelect,
  onClose,
  emptyLabel = 'Kayıt bulunamadı',
}: {
  visible: boolean;
  title: string;
  items: PickableEntity[];
  onSelect: (id: number) => void;
  onClose: () => void;
  emptyLabel?: string;
}) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    if (!q) return items;
    return items.filter((it) =>
      (it.title + ' ' + (it.subtitle ?? '')).toLocaleLowerCase('tr-TR').includes(q),
    );
  }, [items, query]);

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
            />
          </View>
          {filtered.length === 0 ? (
            <Empty title={emptyLabel} iconName="search-outline" />
          ) : (
            <View style={{ maxHeight: 420 }}>
              {filtered.map((it, idx) => (
                <View key={it.id}>
                  <ListRow
                    title={it.title}
                    subtitle={it.subtitle}
                    onPress={() => {
                      onSelect(it.id);
                      onClose();
                    }}
                  />
                  {idx < filtered.length - 1 ? <View style={listDivider} /> : null}
                </View>
              ))}
            </View>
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
});
