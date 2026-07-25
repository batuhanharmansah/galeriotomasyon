import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Header } from '../components/Header';
import { KpiCard } from '../components/KpiCard';
import { Card } from '../components/Card';
import { ListRow, listDivider } from '../components/ListRow';
import { Section } from '../components/Section';
import { Empty } from '../components/Empty';
import { ErrorBanner } from '../components/ErrorBanner';
import { formatMoney } from '../components/MoneyText';
import { useAuth } from '../auth/AuthContext';
import { getDailyClose, type DailyCloseResponse, type DailyCloseRow } from '../api';
import { palette, radius, spacing, typography } from '../theme';

function formatDateTR(iso: string): string {
  try {
    return new Date(iso + 'T00:00:00').toLocaleDateString('tr-TR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
  } catch {
    return iso;
  }
}
function formatTime(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '—';
  }
}

export function DayCloseScreen() {
  const { token, tenantId } = useAuth();
  const [date, setDate] = useState<string | undefined>(undefined);
  const [data, setData] = useState<DailyCloseResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (target?: string, isRefresh = false) => {
      if (!token || !tenantId) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await getDailyClose(token, tenantId, target);
        setData(res);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Gün sonu yüklenemedi');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, tenantId],
  );

  useEffect(() => {
    void load(date, false);
  }, [date, load]);

  const goPrev = () => {
    if (data?.previous_date) setDate(data.previous_date);
  };
  const goNext = () => {
    if (data?.next_date) setDate(data.next_date);
  };
  const goToday = () => setDate(undefined);

  return (
    <Screen refreshing={refreshing} onRefresh={() => load(date, true)}>
      <Header title="Gün sonu" subtitle={data ? formatDateTR(data.date) : 'Bugünün özeti'} />
      <ErrorBanner message={error} />

      <View style={styles.nav}>
        <NavBtn icon="chevron-back" label="Önceki" onPress={goPrev} />
        <Pressable onPress={goToday} style={styles.todayBtn}>
          <Ionicons name="today-outline" size={16} color={palette.textStrong} />
          <Text style={styles.todayText}>{data?.is_today ? 'Bugün' : 'Bugüne dön'}</Text>
        </Pressable>
        <NavBtn icon="chevron-forward" label="Sonraki" onPress={goNext} disabled={data?.is_today} />
      </View>

      {loading && !data ? (
        <View style={styles.loader}>
          <ActivityIndicator color={palette.brandGlow} />
        </View>
      ) : null}

      {data ? (
        <>
          <View style={styles.kpiGrid}>
            <View style={styles.kpiCol}>
              <KpiCard label="Satış" value={data.totals.sale_total} variant="kpiSuccess" hint={`${data.counts.sales} işlem`} />
              <KpiCard label="Alım" value={data.totals.purchase_total} variant="kpiInfo" hint={`${data.counts.purchases} işlem`} />
            </View>
            <View style={styles.kpiCol}>
              <KpiCard label="Masraf" value={data.totals.expense_total} variant="kpiDanger" hint={`${data.counts.expenses} işlem`} />
              <KpiCard label="Net nakit" value={data.totals.net_cash} variant="kpiPrimary" hint={`Giren ${formatMoney(data.totals.cash_in)} · Çıkan ${formatMoney(data.totals.cash_out)}`} />
            </View>
          </View>

          <DaySection title="Satışlar" rows={data.sales} type="sale" canFin={data.financials_visible} />
          <DaySection title="Alımlar" rows={data.purchases} type="purchase" canFin={data.financials_visible} />
          <DaySection title="Masraflar" rows={data.expenses} type="expense" canFin={data.financials_visible} />
          <DaySection title="Kasa hareketleri" rows={data.movements} type="movement" canFin={data.financials_visible} />
        </>
      ) : null}
    </Screen>
  );
}

function NavBtn({ icon, label, onPress, disabled }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      style={({ pressed }) => [styles.navBtn, pressed && !disabled && styles.navPressed, disabled && styles.navDisabled]}
    >
      <Ionicons name={icon} size={18} color={disabled ? palette.textSubtle : palette.textStrong} />
      <Text style={[styles.navText, disabled && { color: palette.textSubtle }]}>{label}</Text>
    </Pressable>
  );
}

function DaySection({ title, rows, type, canFin }: { title: string; rows: DailyCloseRow[]; type: 'sale' | 'purchase' | 'expense' | 'movement'; canFin: boolean }) {
  if (rows.length === 0) {
    return (
      <Card>
        <Section title={title} />
        <Empty title="Kayıt yok" iconName="calendar-outline" />
      </Card>
    );
  }
  return (
    <Card padded={false}>
      <View style={styles.sectionPad}>
        <Section title={`${title} · ${rows.length}`} />
      </View>
      {rows.map((r, idx) => (
        <View key={`${type}-${r.id}`}>
          <ListRow
            title={rowTitle(r, type)}
            subtitle={rowSubtitle(r, type)}
            right={
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[styles.amount, amountTone(type, r), !canFin && { color: palette.textSubtle }]}>
                  {canFin ? formatMoney(r.amount ?? 0) + ' ₺' : '•••'}
                </Text>
                <Text style={styles.rowTime}>{formatTime(r.occurred_at ?? r.sold_at ?? r.purchased_at)}</Text>
              </View>
            }
          />
          {idx < rows.length - 1 ? <View style={listDivider} /> : null}
        </View>
      ))}
    </Card>
  );
}

function rowTitle(r: DailyCloseRow, type: 'sale' | 'purchase' | 'expense' | 'movement'): string {
  switch (type) {
    case 'sale':
      return r.plate ? `${r.plate}${r.contact_name ? ' · ' + r.contact_name : ''}` : (r.contact_name ?? 'Satış');
    case 'purchase':
      return r.plate ?? 'Alım';
    case 'expense':
      return r.category_name ?? r.description ?? 'Masraf';
    case 'movement':
      return r.account_name ?? 'Kasa';
  }
}
function rowSubtitle(r: DailyCloseRow, type: 'sale' | 'purchase' | 'expense' | 'movement'): string | undefined {
  switch (type) {
    case 'sale':
      return [r.payment_method, r.treasury_account_name, r.invoice_no].filter(Boolean).join(' · ') || undefined;
    case 'purchase':
      return [r.invoice_no, r.notes].filter(Boolean).join(' · ') || undefined;
    case 'expense':
      return [r.vehicle_plate, r.treasury_account_name, r.description].filter(Boolean).join(' · ') || undefined;
    case 'movement':
      return [r.direction === 'in' ? 'Giren' : r.direction === 'out' ? 'Çıkan' : undefined, r.description].filter(Boolean).join(' · ') || undefined;
  }
}
function amountTone(type: string, r: DailyCloseRow) {
  if (type === 'expense') return { color: palette.danger };
  if (type === 'sale') return { color: palette.success };
  if (type === 'movement') return { color: r.direction === 'in' ? palette.success : palette.danger };
  return { color: palette.text };
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'space-between' },
  navBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    backgroundColor: palette.surface,
  },
  navPressed: { backgroundColor: palette.surfaceStrong },
  navDisabled: { opacity: 0.5 },
  navText: { color: palette.textStrong, fontSize: 13, fontWeight: '600' },
  todayBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: palette.brand,
  },
  todayText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  loader: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  kpiGrid: { flexDirection: 'row', gap: spacing.sm },
  kpiCol: { flex: 1, gap: spacing.sm },
  sectionPad: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.xs },
  amount: { ...typography.bodyStrong, color: palette.textStrong, fontVariant: ['tabular-nums'] },
  rowTime: { ...typography.caption, color: palette.textMuted, marginTop: 2, fontWeight: '500' },
});
