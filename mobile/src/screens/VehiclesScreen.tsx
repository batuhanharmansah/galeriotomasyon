import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Screen } from '../components/Screen';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { ListRow, listDivider } from '../components/ListRow';
import { Badge } from '../components/Badge';
import { Empty } from '../components/Empty';
import { ErrorBanner } from '../components/ErrorBanner';
import { formatMoney } from '../components/MoneyText';
import { HeaderActionButton } from '../components/FormSheet';
import { LoadMoreFooter } from '../components/LoadMoreFooter';
import { usePaginatedResource } from '../hooks/usePaginatedResource';
import { useAuth } from '../auth/AuthContext';
import { listVehicles, type Vehicle } from '../api';
import { VEHICLE_STATUS_BADGE, VEHICLE_STATUS_LABELS, labelOf } from '../labels';
import type { VehiclesStackParamList } from '../navigation/types';
import { palette, radius, spacing, typography } from '../theme';

type Filter = 'all' | 'in_stock' | 'sold' | 'reserved';
const FILTERS: Filter[] = ['all', 'in_stock', 'sold', 'reserved'];
const FILTER_LABELS: Record<Filter, string> = { all: 'Tümü', in_stock: 'Stok', sold: 'Satıldı', reserved: 'Rezerve' };
type Nav = NativeStackNavigationProp<VehiclesStackParamList, 'VehiclesList'>;

export function VehiclesScreen() {
  const navigation = useNavigation<Nav>();
  const { hasPermission } = useAuth();
  const canManage = hasPermission('vehicles.manage');
  const [filter, setFilter] = useState<Filter>('all');
  const {
    items,
    total,
    loading,
    refreshing,
    loadingMore,
    loadMoreError,
    error,
    loadMore,
    retryLoadMore,
    reload,
  } = usePaginatedResource(
    (token, tid, page) => listVehicles(token, tid, { ...page, filters: { status: filter === 'all' ? undefined : filter } }),
    [filter],
  );

  return (
    <Screen refreshing={refreshing} onRefresh={reload} onEndReached={loadMore}>
      <Header
        title="Araçlar"
        subtitle={`${FILTER_LABELS[filter]}: ${total ?? items.length} araç`}
        right={canManage ? <HeaderActionButton label="Araç ekle" onPress={() => navigation.navigate('VehicleForm', { mode: 'create' })} /> : undefined}
      />
      <ErrorBanner message={error} />

      <View style={styles.filters}>
        {FILTERS.map((f) => (
          <FilterChip key={f} label={FILTER_LABELS[f]} active={filter === f} onPress={() => setFilter(f)} />
        ))}
      </View>

      {loading && items.length === 0 ? (
        <View style={styles.loader}>
          <ActivityIndicator color={palette.brandGlow} />
        </View>
      ) : items.length === 0 ? (
        <Card>
          <Empty title="Bu filtrede araç yok" iconName="car-sport-outline" />
        </Card>
      ) : (
        <Card padded={false}>
          {items.map((v, idx) => (
            <View key={v.id}>
              <VehicleRow
                v={v}
                onPress={() => navigation.navigate('VehicleDetail', { id: v.id, plate: v.plate })}
              />
              {idx < items.length - 1 ? <View style={listDivider} /> : null}
            </View>
          ))}
        </Card>
      )}
      <LoadMoreFooter loading={loadingMore} error={loadMoreError} onRetry={retryLoadMore} />
    </Screen>
  );
}

function VehicleRow({ v, onPress }: { v: Vehicle; onPress: () => void }) {
  const badge = VEHICLE_STATUS_BADGE[v.status] ?? { bg: 'rgba(148,163,184,0.2)', fg: '#cbd5e1' };
  const model = [v.brand, v.model, v.model_year ? `(${v.model_year})` : ''].filter(Boolean).join(' ');
  const price = v.status === 'sold' ? v.sale_price : v.purchase_price;
  return (
    <ListRow
      onPress={onPress}
      leading={
        <View style={styles.iconCircle}>
          <Ionicons name="car-sport" size={22} color={palette.brandGlow} />
        </View>
      }
      title={v.plate || v.vin || 'Araç'}
      subtitle={model || 'Marka/model bilgisi yok'}
      right={
        <View style={{ alignItems: 'flex-end', gap: 6 }}>
          <Text style={styles.price}>{price != null ? formatMoney(price) + ' ₺' : '—'}</Text>
          <Badge label={labelOf(VEHICLE_STATUS_LABELS, v.status)} bg={badge.bg} fg={badge.fg} />
        </View>
      }
    />
  );
}

function FilterChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.chipPressed]}>
      <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    backgroundColor: palette.surface,
  },
  chipActive: { backgroundColor: palette.brand, borderColor: palette.brandGlow },
  chipPressed: { opacity: 0.85 },
  chipLabel: { color: palette.text, fontSize: 13, fontWeight: '600' },
  chipLabelActive: { color: '#fff' },
  loader: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: 'rgba(99,102,241,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  price: { ...typography.bodyStrong, color: palette.textStrong, fontVariant: ['tabular-nums'] },
});
