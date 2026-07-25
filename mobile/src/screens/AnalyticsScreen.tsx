import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { ListRow, listDivider } from '../components/ListRow';
import { Empty } from '../components/Empty';
import { ErrorBanner } from '../components/ErrorBanner';
import { formatMoney } from '../components/MoneyText';
import { LabeledInput } from '../components/FormSheet';
import { EntityPickerModal, type PickableEntity } from '../components/EntityPickerModal';
import { useResource } from '../hooks/useResource';
import { useAuth } from '../auth/AuthContext';
import {
  getProfitCompare,
  getVehicleCompare,
  listVehicles,
  type ProfitCompareResponse,
  type VehicleCompareRow,
} from '../api';
import { palette, radius, spacing, typography } from '../theme';

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export function AnalyticsScreen() {
  const { token, tenantId } = useAuth();
  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);

  return (
    <Screen>
      <Header title="Analiz & Kıyaslama" subtitle="Dönem ve araç bazlı kâr karşılaştırması" />
      <PeriodCompareCard token={token} tenantId={tenantId} today={today} />
      <VehicleCompareCard token={token} tenantId={tenantId} />
    </Screen>
  );
}

function PeriodCompareCard({
  token, tenantId, today,
}: { token: string | null; tenantId: number | null; today: string }) {
  const [aFrom, setAFrom] = useState(isoDaysAgo(30));
  const [aTo, setATo] = useState(today);
  const [bFrom, setBFrom] = useState(isoDaysAgo(60));
  const [bTo, setBTo] = useState(isoDaysAgo(31));
  const [result, setResult] = useState<ProfitCompareResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const compare = useCallback(async () => {
    if (!token || !tenantId) return;
    if (!aFrom || !aTo || !bFrom || !bTo) {
      Alert.alert('Eksik bilgi', 'Her iki dönem için de başlangıç ve bitiş tarihi girin.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await getProfitCompare(token, tenantId, { a_from: aFrom, a_to: aTo, b_from: bFrom, b_to: bTo });
      setResult(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Karşılaştırma alınamadı.');
    } finally {
      setLoading(false);
    }
  }, [token, tenantId, aFrom, aTo, bFrom, bTo]);

  return (
    <Card>
      <Text style={styles.sectionTitle}>Dönem Kıyaslama</Text>
      <ErrorBanner message={error} />
      <View style={styles.periodRow}>
        <View style={styles.periodCol}>
          <Text style={styles.periodLabel}>A dönemi</Text>
          <LabeledInput label="Başlangıç" value={aFrom} onChangeText={setAFrom} placeholder="YYYY-MM-DD" />
          <LabeledInput label="Bitiş" value={aTo} onChangeText={setATo} placeholder="YYYY-MM-DD" />
        </View>
        <View style={styles.periodCol}>
          <Text style={styles.periodLabel}>B dönemi</Text>
          <LabeledInput label="Başlangıç" value={bFrom} onChangeText={setBFrom} placeholder="YYYY-MM-DD" />
          <LabeledInput label="Bitiş" value={bTo} onChangeText={setBTo} placeholder="YYYY-MM-DD" />
        </View>
      </View>
      <Pressable onPress={() => void compare()} style={({ pressed }) => [styles.compareBtn, pressed && { opacity: 0.85 }]}>
        {loading ? <ActivityIndicator color={palette.textStrong} /> : <Text style={styles.compareBtnText}>Karşılaştır</Text>}
      </Pressable>

      {result ? (
        <View style={styles.resultRow}>
          <PeriodResult label="A" metrics={result.a} />
          <PeriodResult label="B" metrics={result.b} />
        </View>
      ) : null}
    </Card>
  );
}

function PeriodResult({ label, metrics }: { label: string; metrics: ProfitCompareResponse['a'] }) {
  return (
    <View style={styles.periodResultCol}>
      <Text style={styles.periodResultLabel}>{label} ({metrics.range.from} → {metrics.range.to})</Text>
      <Text style={styles.kpiValue}>{formatMoney(metrics.net_estimate)} ₺</Text>
      <Text style={styles.kpiCaption}>Net tahmin</Text>
      <Text style={styles.kpiSecondary}>Satış karı: {formatMoney(metrics.profit_from_sold_vehicles)} ₺</Text>
      <Text style={styles.kpiSecondary}>Masraf: {formatMoney(metrics.expense_total)} ₺</Text>
      <Text style={styles.kpiSecondary}>Satılan araç: {metrics.vehicles_sold}</Text>
    </View>
  );
}

function VehicleCompareCard({ token, tenantId }: { token: string | null; tenantId: number | null }) {
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [rows, setRows] = useState<VehicleCompareRow[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: vehiclesData } = useResource((t, tid) => listVehicles(t, tid));
  const pickable: PickableEntity[] = useMemo(
    () =>
      (vehiclesData?.data ?? [])
        .filter((v) => !selectedIds.includes(v.id))
        .map((v) => ({ id: v.id, title: v.plate, subtitle: [v.brand, v.model].filter(Boolean).join(' ') })),
    [vehiclesData, selectedIds],
  );

  const addVehicle = (id: number) => {
    if (selectedIds.length >= 4) return;
    setSelectedIds((prev) => [...prev, id]);
  };
  const removeVehicle = (id: number) => {
    setSelectedIds((prev) => prev.filter((x) => x !== id));
    setRows(null);
  };

  const compare = useCallback(async () => {
    if (!token || !tenantId || selectedIds.length === 0) return;
    setLoading(true);
    setError(null);
    try {
      const res = await getVehicleCompare(token, tenantId, selectedIds);
      setRows(res.vehicles);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Karşılaştırma alınamadı.');
    } finally {
      setLoading(false);
    }
  }, [token, tenantId, selectedIds]);

  return (
    <Card>
      <Text style={styles.sectionTitle}>Araç Kıyaslama (en fazla 4)</Text>
      <ErrorBanner message={error} />

      <View style={styles.chipRow}>
        {selectedIds.map((id) => {
          const v = vehiclesData?.data.find((x) => x.id === id);
          return (
            <View key={id} style={styles.selectedChip}>
              <Text style={styles.selectedChipText}>{v?.plate ?? `#${id}`}</Text>
              <Pressable onPress={() => removeVehicle(id)} hitSlop={8}>
                <Ionicons name="close-circle" size={16} color={palette.textMuted} />
              </Pressable>
            </View>
          );
        })}
        {selectedIds.length < 4 ? (
          <Pressable onPress={() => setPickerOpen(true)} style={styles.addChip}>
            <Ionicons name="add" size={16} color={palette.brandGlow} />
            <Text style={styles.addChipText}>Araç ekle</Text>
          </Pressable>
        ) : null}
      </View>

      <Pressable
        onPress={() => void compare()}
        disabled={selectedIds.length === 0}
        style={({ pressed }) => [styles.compareBtn, selectedIds.length === 0 && { opacity: 0.4 }, pressed && { opacity: 0.85 }]}
      >
        {loading ? <ActivityIndicator color={palette.textStrong} /> : <Text style={styles.compareBtnText}>Karşılaştır</Text>}
      </Pressable>

      {rows && rows.length === 0 ? <Empty title="Sonuç yok" iconName="car-sport-outline" /> : null}

      {rows && rows.length > 0 ? (
        <View style={{ marginTop: spacing.md }}>
          {rows.map((r, idx) => (
            <View key={r.id}>
              <ListRow
                title={r.plate}
                subtitle={`${r.status === 'sold' ? 'Satıldı' : r.status === 'reserved' ? 'Rezerve' : 'Stokta'} · Alış: ${formatMoney(r.purchase_price)} ₺ · Masraf: ${formatMoney(r.expense_total)} ₺`}
                right={
                  <Text style={[styles.amount, r.estimated_profit != null && r.estimated_profit < 0 && { color: palette.danger }]}>
                    {r.estimated_profit != null ? `${formatMoney(r.estimated_profit)} ₺` : '—'}
                  </Text>
                }
              />
              {idx < rows.length - 1 ? <View style={listDivider} /> : null}
            </View>
          ))}
        </View>
      ) : null}

      <EntityPickerModal
        visible={pickerOpen}
        title="Araç seç"
        items={pickable}
        onSelect={addVehicle}
        onClose={() => setPickerOpen(false)}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { ...typography.overline, color: palette.textMuted, marginBottom: spacing.sm },
  periodRow: { flexDirection: 'row', gap: spacing.md },
  periodCol: { flex: 1, gap: spacing.sm },
  periodLabel: { ...typography.caption, color: palette.textStrong, fontWeight: '700' },
  compareBtn: {
    marginTop: spacing.md, backgroundColor: palette.brandGlow, borderRadius: radius.md,
    alignItems: 'center', justifyContent: 'center', paddingVertical: 12,
  },
  compareBtnText: { ...typography.bodyStrong, color: '#1b1530', fontWeight: '700' },
  resultRow: { flexDirection: 'row', gap: spacing.lg, marginTop: spacing.lg },
  periodResultCol: { flex: 1, gap: 2 },
  periodResultLabel: { ...typography.caption, color: palette.textMuted, marginBottom: 4 },
  kpiValue: { ...typography.bodyStrong, color: palette.textStrong, fontSize: 18, fontVariant: ['tabular-nums'] },
  kpiCaption: { ...typography.caption, color: palette.textMuted, marginBottom: 4 },
  kpiSecondary: { ...typography.caption, color: palette.textMuted },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  selectedChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(99,102,241,0.18)', borderRadius: radius.sm,
    paddingHorizontal: 10, paddingVertical: 6,
  },
  selectedChipText: { ...typography.caption, color: palette.textStrong, fontWeight: '600' },
  addChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    borderWidth: 1, borderColor: palette.surfaceBorder, borderStyle: 'dashed',
    borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 6,
  },
  addChipText: { ...typography.caption, color: palette.brandGlow, fontWeight: '600' },
  amount: { ...typography.bodyStrong, color: palette.textStrong, fontVariant: ['tabular-nums'] },
});
