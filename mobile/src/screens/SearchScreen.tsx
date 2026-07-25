import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { ListRow, listDivider } from '../components/ListRow';
import { Empty } from '../components/Empty';
import { ErrorBanner } from '../components/ErrorBanner';
import { useAuth } from '../auth/AuthContext';
import { search, type SearchResponse, type SearchResultItem } from '../api';
import { palette, radius, spacing, typography } from '../theme';

const GROUP_LABELS: Record<string, { title: string; icon: keyof typeof Ionicons.glyphMap }> = {
  vehicles: { title: 'Araçlar', icon: 'car-sport-outline' },
  contacts: { title: 'Cariler', icon: 'people-outline' },
  employees: { title: 'Personel', icon: 'person-circle-outline' },
  partners: { title: 'Ortaklar', icon: 'people-circle-outline' },
};

export function SearchScreen() {
  const { token, tenantId } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResponse['data'] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSearch = useCallback(
    async (q: string) => {
      if (!token || !tenantId || q.trim().length < 2) {
        setResults(null);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const res = await search(token, tenantId, q.trim());
        setResults(res.data);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Arama başarısız.');
      } finally {
        setLoading(false);
      }
    },
    [token, tenantId],
  );

  const onChangeText = (v: string) => {
    setQuery(v);
    void runSearch(v);
  };

  const groups = results ? (Object.keys(results) as Array<keyof SearchResponse['data']>).filter((k) => (results[k]?.length ?? 0) > 0) : [];
  const totalCount = groups.reduce((sum, k) => sum + (results?.[k]?.length ?? 0), 0);

  return (
    <Screen keyboard>
      <Header title="Hızlı Arama" subtitle="Araç, cari, personel ve ortaklarda arayın" />
      <View style={styles.searchRow}>
        <Ionicons name="search" size={18} color={palette.textMuted} />
        <TextInput
          value={query}
          onChangeText={onChangeText}
          placeholder="En az 2 karakter yazın…"
          placeholderTextColor={palette.textSubtle}
          style={styles.searchInput}
          autoFocus
        />
        {loading ? <ActivityIndicator color={palette.brandGlow} size="small" /> : null}
      </View>
      <ErrorBanner message={error} />

      {query.trim().length >= 2 && !loading && totalCount === 0 ? (
        <Card><Empty title="Sonuç bulunamadı" iconName="search-outline" /></Card>
      ) : null}

      {groups.map((key) => {
        const meta = GROUP_LABELS[key] ?? { title: key, icon: 'ellipse-outline' as const };
        const items = results?.[key] ?? [];
        return (
          <Card key={key} padded={false}>
            <View style={styles.groupHeader}>
              <Ionicons name={meta.icon} size={16} color={palette.brandGlow} />
              <Text style={styles.groupTitle}>{meta.title} ({items.length})</Text>
            </View>
            {items.map((it: SearchResultItem, idx: number) => (
              <View key={it.id}>
                <ListRow title={it.title} subtitle={it.subtitle ?? undefined} />
                {idx < items.length - 1 ? <View style={listDivider} /> : null}
              </View>
            ))}
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.surfaceBorder, borderRadius: radius.md,
    paddingHorizontal: spacing.md, paddingVertical: 4,
  },
  searchInput: { flex: 1, color: palette.textStrong, fontSize: 15, paddingVertical: 10 },
  groupHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, padding: spacing.lg, paddingBottom: spacing.sm },
  groupTitle: { ...typography.overline, color: palette.textMuted },
});
