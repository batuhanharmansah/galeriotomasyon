import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Header } from '../components/Header';
import { KpiCard } from '../components/KpiCard';
import { Card } from '../components/Card';
import { ListRow, listDivider } from '../components/ListRow';
import { Section } from '../components/Section';
import { Empty } from '../components/Empty';
import { ErrorBanner } from '../components/ErrorBanner';
import { PrimaryButton } from '../components/PrimaryButton';
import { useAuth } from '../auth/AuthContext';
import { useResource } from '../hooks/useResource';
import { getDashboard, type RecentTreasuryMovement } from '../api';
import { formatInt, formatMoney } from '../components/MoneyText';
import { palette, radius, spacing, typography } from '../theme';

export function DashboardScreen() {
  const { user, tenants, tenantId, selectTenant, logout } = useAuth();
  const { data, loading, refreshing, error, reload } = useResource(
    (token, tid) => getDashboard(token, tid),
  );

  const rangeLabel = data?.range ? `${data.range.from} → ${data.range.to}` : '—';
  const tenantLabel = tenants.find((t) => t.id === tenantId)?.name ?? 'Galeri';

  return (
    <Screen refreshing={refreshing || loading} onRefresh={reload}>
      <Header title={`Merhaba, ${user?.name?.split(' ')[0] ?? 'ekip'}`} subtitle={`${tenantLabel} · ${rangeLabel}`} />
      <ErrorBanner message={error} />

      {tenants.length > 1 ? (
        <Card padded={false} style={styles.tenantCard}>
          <Text style={styles.tenantTitle}>Aktif galeri</Text>
          <View style={styles.tenantRow}>
            {tenants.map((t) => {
              const active = t.id === tenantId;
              return (
                <Text
                  key={t.id}
                  onPress={() => void selectTenant(t.id)}
                  style={[styles.tenantChip, active && styles.tenantChipActive]}
                >
                  {t.name}
                </Text>
              );
            })}
          </View>
        </Card>
      ) : null}

      <View style={styles.kpiGrid}>
        <View style={styles.kpiCol}>
          <KpiCard label="Net tahmini" value={data?.net_estimate} variant="kpiPrimary" />
          <KpiCard label="Kâr (satılan araç)" value={data?.profit_from_sold_vehicles} variant="kpiSuccess" />
        </View>
        <View style={styles.kpiCol}>
          <KpiCard label="Masraf" value={data?.expense_total} variant="kpiDanger" />
          <KpiCard label="Kasa toplamı" value={data?.treasury_total_balance} variant="kpiInfo" />
        </View>
      </View>

      <Card>
        <Text style={styles.cardTitle}>Stok & satışlar</Text>
        <View style={styles.metricsRow}>
          <Metric label="Stokta" value={formatInt(data?.vehicles_in_stock ?? 0)} />
          <Metric label="Bu dönem satılan" value={formatInt(data?.vehicles_sold_in_range ?? 0)} />
        </View>
      </Card>

      <Card>
        <Text style={styles.cardTitle}>Cari bakiyeler</Text>
        <View style={styles.metricsRow}>
          <Metric label="Alacak" tone="success" value={formatMoney(data?.contacts_receivable_total) + ' ₺'} />
          <Metric label="Borç" tone="danger" value={formatMoney(data?.contacts_payable_total) + ' ₺'} />
        </View>
      </Card>

      {data?.recent_treasury_movements && data.recent_treasury_movements.length > 0 ? (
        <Card padded={false}>
          <View style={styles.sectionHeadPad}>
            <Section title="Son kasa hareketleri" />
          </View>
          {data.recent_treasury_movements.slice(0, 6).map((m, idx, arr) => (
            <View key={m.id}>
              <TreasuryRow m={m} />
              {idx < arr.length - 1 ? <View style={listDivider} /> : null}
            </View>
          ))}
        </Card>
      ) : !loading ? (
        <Card>
          <Empty title="Henüz kasa hareketi yok" iconName="wallet-outline" hint="Kasa/banka giriş-çıkışları burada listelenir." />
        </Card>
      ) : null}

      <View style={{ height: spacing.md }} />
      <PrimaryButton title="Çıkış yap" variant="ghost" onPress={() => void logout()} />
    </Screen>
  );
}

function Metric({ label, value, tone = 'default' }: { label: string; value: string; tone?: 'default' | 'success' | 'danger' }) {
  const color = tone === 'success' ? palette.success : tone === 'danger' ? palette.danger : palette.textStrong;
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, { color }]}>{value}</Text>
    </View>
  );
}

function TreasuryRow({ m }: { m: RecentTreasuryMovement }) {
  const isIn = m.direction === 'in';
  const date = m.occurred_at ? new Date(m.occurred_at).toLocaleString('tr-TR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }) : '';
  const sub = [m.account_name, m.description].filter(Boolean).join(' · ') || (isIn ? 'Giriş' : 'Çıkış');
  return (
    <ListRow
      leading={
        <View style={[styles.moveIcon, { backgroundColor: isIn ? 'rgba(34,211,165,0.18)' : 'rgba(248,113,113,0.18)' }]}>
          <Ionicons
            name={isIn ? 'arrow-down-circle' : 'arrow-up-circle'}
            size={22}
            color={isIn ? palette.success : palette.danger}
          />
        </View>
      }
      title={m.account_name ?? (isIn ? 'Kasa girişi' : 'Kasa çıkışı')}
      subtitle={sub}
      right={
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Text style={[styles.moveAmount, { color: isIn ? palette.success : palette.danger }]}>
            {isIn ? '+' : '−'} {formatMoney(m.amount)} ₺
          </Text>
          <Text style={styles.moveDate}>{date}</Text>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  tenantCard: { padding: spacing.md, gap: spacing.sm },
  tenantTitle: { ...typography.caption, color: palette.textMuted, paddingHorizontal: spacing.xs },
  tenantRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tenantChip: {
    color: palette.text,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    overflow: 'hidden',
    fontSize: 13,
    fontWeight: '600',
  },
  tenantChipActive: {
    backgroundColor: palette.brand,
    borderColor: palette.brandGlow,
    color: '#fff',
  },
  kpiGrid: { flexDirection: 'row', gap: spacing.sm },
  kpiCol: { flex: 1, gap: spacing.sm },
  cardTitle: { ...typography.heading, color: palette.textStrong, marginBottom: spacing.sm },
  metricsRow: { flexDirection: 'row', gap: spacing.lg },
  metric: { flex: 1, gap: 4 },
  metricLabel: { ...typography.caption, color: palette.textMuted },
  metricValue: { ...typography.money, color: palette.textStrong, fontVariant: ['tabular-nums'] },
  sectionHeadPad: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.xs },
  moveIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moveAmount: { ...typography.bodyStrong, fontVariant: ['tabular-nums'] },
  moveDate: { ...typography.caption, color: palette.textMuted, fontWeight: '500' },
});
