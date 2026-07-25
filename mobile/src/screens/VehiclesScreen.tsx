import { useMemo, useState } from 'react';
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
import { useResource } from '../hooks/useResource';
import { useAuth } from '../auth/AuthContext';
import { listVehicles, type Vehicle } from '../api';
import { VEHICLE_STATUS_BADGE, VEHICLE_STATUS_LABELS, labelOf } from '../labels';
import type { VehiclesStackParamList } from '../navigation/types';
import { palette, radius, spacing, typography } from '../theme';

type Filter = 'all' | 'in_stock' | 'sold' | 'reserved';
type Nav = NativeStackNavigationProp<VehiclesStackParamList, 'VehiclesList'>;

export function VehiclesScreen() {
  const navigation = useNavigation<Nav>();
  const { hasPermission } = useAuth();
  const canManage = hasPermission('vehicles.manage');
  const [filter, setFilter] = useState<Filter>('all');
  const { data, loading, refreshing, error, reload } = useResource((token, tid) => listVehicles(token, tid));

  const items = useMemo(() => {
    const all = data?.data ?? [];
    if (filter === 'all') return all;
    return all.filter((v) => v.status === filter);
  }, [data, filter]);

  const counts = useMemo(() => {
    const all = data?.data ?? [];
    return {
      all: all.length,
      in_stock: all.filter((x) => x.status === 'in_stock').length,
      sold: all.filter((x) => x.status === 'sold').length,
      reserved: all.filter((x) => x.status === 'reserved').length,
    };
  }, [data]);

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <Header
        title="Araçlar"
        subtitle={`Toplam ${counts.all} araç · ${counts.in_stock} stokta · ${counts.sold} satıldı`}
        right={canManage ? <HeaderActionButton label="Araç ekle" onPress={() => navigation.navigate('VehicleForm', { mode: 'create' })} /> : undefined}
      />
      <ErrorBanner message={error} />

      <View style={styles.filters}>
        <FilterChip label="Tümü" active={filter === 'all'} count={counts.all} onPress={() => setFilter('all')} />
        <FilterChip label="Stok" active={filter === 'in_stock'} count={counts.in_stock} onPress={() => setFilter('in_stock')} />
        <FilterChip label="Satıldı" active={filter === 'sold'} count={counts.sold} onPress={() => setFilter('sold')} />
        <FilterChip label="Rezerve" active={filter === 'reserved'} count={counts.reserved} onPress={() => setFilter('reserved')} />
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

function FilterChip({ label, active, count, onPress }: { label: string; active: boolean; count: number; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.chipPressed]}>
      <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>
        {label} · {count}
      </Text>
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
