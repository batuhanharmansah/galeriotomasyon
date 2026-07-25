import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { ListRow, listDivider } from '../components/ListRow';
import { ErrorBanner } from '../components/ErrorBanner';
import { formatMoney } from '../components/MoneyText';
import { ChipSelect } from '../components/FormSheet';
import { useResource } from '../hooks/useResource';
import { useAuth } from '../auth/AuthContext';
import { getFinancialPeriodReport, reportDownloadUrl, type FinancialPeriodParams } from '../api';
import { palette, radius, spacing, typography } from '../theme';

const PERIOD_OPTIONS: { value: FinancialPeriodParams['period']; label: string }[] = [
  { value: 'week', label: 'Bu hafta' },
  { value: 'month', label: 'Bu ay' },
  { value: 'year', label: 'Bu yıl' },
];

export function ReportsScreen() {
  const { token, tenantId, hasPermission } = useAuth();
  const canExport = hasPermission('reports.export');
  const [period, setPeriod] = useState<FinancialPeriodParams['period']>('month');
  const [downloading, setDownloading] = useState<string | null>(null);

  const { data, loading, refreshing, error, reload } = useResource(
    (t, tid) => getFinancialPeriodReport(t, tid, { period }),
    [period],
  );

  const download = useCallback(
    async (kind: 'monthly-profit-pdf' | 'monthly-profit-xlsx' | 'financial-period-pdf', fileName: string) => {
      if (!token || !tenantId) return;
      setDownloading(kind);
      try {
        const url = reportDownloadUrl(kind, kind === 'financial-period-pdf' ? { period } : {});
        const destination = new File(Paths.cache, fileName);
        const file = await File.downloadFileAsync(url, destination, {
          headers: { Authorization: `Bearer ${token}`, 'X-Tenant-Id': String(tenantId) },
          idempotent: true,
        });
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(file.uri);
        } else {
          Alert.alert('İndirildi', `Rapor kaydedildi: ${file.uri}`);
        }
      } catch (e) {
        Alert.alert('Hata', e instanceof Error ? e.message : 'Rapor indirilemedi.');
      } finally {
        setDownloading(null);
      }
    },
    [token, tenantId, period],
  );

  const t = data?.treasury;
  const vs = data?.vehicle_sales;
  const ex = data?.expenses;
  const pl = data?.profit_loss;

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <Header title="Raporlar" subtitle={data?.period_label ?? 'Finansal özet ve dışa aktarım'} />
      <ErrorBanner message={error} />

      <ChipSelect
        label="Dönem"
        value={period ?? 'month'}
        options={PERIOD_OPTIONS.map((o) => ({ value: o.value as string, label: o.label }))}
        onChange={(v) => setPeriod(v as FinancialPeriodParams['period'])}
      />

      {loading && !data ? (
        <View style={styles.loader}><ActivityIndicator color={palette.brandGlow} /></View>
      ) : data ? (
        <>
          <Card>
            <Text style={styles.sectionTitle}>Kasa Hareketleri</Text>
            <View style={styles.kpiRow}>
              <Kpi label="Giriş" value={t?.cash_in} tone="pos" />
              <Kpi label="Çıkış" value={t?.cash_out} tone="neg" />
              <Kpi label="Net" value={t?.net_cash_movement} />
            </View>
          </Card>

          <Card>
            <Text style={styles.sectionTitle}>Araç Satışları</Text>
            <View style={styles.kpiRow}>
              <Kpi label="Satılan araç" value={vs?.sold_count} isCount />
              <Kpi label="Satış karı" value={vs?.profit_from_sales} tone="pos" />
            </View>
          </Card>

          <Card>
            <Text style={styles.sectionTitle}>Masraflar</Text>
            <View style={styles.kpiRow}>
              <Kpi label="Toplam masraf" value={ex?.total} tone="neg" />
              <Kpi label="Kayıt sayısı" value={ex?.line_count} isCount />
            </View>
          </Card>

          <Card>
            <Text style={styles.sectionTitle}>Kâr / Zarar</Text>
            <View style={styles.kpiRow}>
              <Kpi label="Brüt araç karı" value={pl?.gross_vehicle_profit} tone="pos" />
              <Kpi label="Masraf toplamı" value={pl?.expense_total} tone="neg" />
              <Kpi label="Net tahmini kâr" value={pl?.net_operating_estimate} highlight />
            </View>
          </Card>

          {canExport ? (
            <Card padded={false}>
              <ListRow
                onPress={downloading ? undefined : () => void download('financial-period-pdf', `donem-raporu-${period}.pdf`)}
                leading={<View style={styles.iconCircle}><Ionicons name="document-text-outline" size={20} color={palette.brandGlow} /></View>}
                title="Dönem raporu (PDF)"
                subtitle={`${data.period_label} özeti`}
                right={downloading === 'financial-period-pdf' ? <ActivityIndicator size="small" color={palette.brandGlow} /> : <Ionicons name="download-outline" size={18} color={palette.textMuted} />}
              />
              <View style={listDivider} />
              <ListRow
                onPress={downloading ? undefined : () => void download('monthly-profit-pdf', 'aylik-kar-raporu.pdf')}
                leading={<View style={styles.iconCircle}><Ionicons name="stats-chart-outline" size={20} color={palette.brandGlow} /></View>}
                title="Aylık kâr raporu (PDF)"
                subtitle="Satılan araçlar bazında kâr dökümü"
                right={downloading === 'monthly-profit-pdf' ? <ActivityIndicator size="small" color={palette.brandGlow} /> : <Ionicons name="download-outline" size={18} color={palette.textMuted} />}
              />
              <View style={listDivider} />
              <ListRow
                onPress={downloading ? undefined : () => void download('monthly-profit-xlsx', 'aylik-kar-raporu.xlsx')}
                leading={<View style={styles.iconCircle}><Ionicons name="grid-outline" size={20} color={palette.brandGlow} /></View>}
                title="Aylık kâr raporu (Excel)"
                subtitle="Aynı veri, .xlsx formatında"
                right={downloading === 'monthly-profit-xlsx' ? <ActivityIndicator size="small" color={palette.brandGlow} /> : <Ionicons name="download-outline" size={18} color={palette.textMuted} />}
              />
            </Card>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

function Kpi({
  label, value, tone, isCount, highlight,
}: {
  label: string; value: number | null | undefined; tone?: 'pos' | 'neg'; isCount?: boolean; highlight?: boolean;
}) {
  const display = value == null ? '—' : isCount ? String(value) : `${formatMoney(value)} ₺`;
  return (
    <View style={styles.kpi}>
      <Text style={styles.kpiLabel}>{label}</Text>
      <Text
        style={[
          styles.kpiValue,
          tone === 'pos' && { color: palette.success },
          tone === 'neg' && { color: palette.danger },
          highlight && { color: palette.brandGlow, fontSize: 18 },
        ]}
      >
        {display}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loader: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  sectionTitle: { ...typography.overline, color: palette.textMuted, marginBottom: spacing.sm },
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  kpi: { minWidth: 100, gap: 2 },
  kpiLabel: { ...typography.caption, color: palette.textMuted },
  kpiValue: { ...typography.bodyStrong, color: palette.textStrong, fontVariant: ['tabular-nums'] },
  iconCircle: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: 'rgba(99,102,241,0.18)', alignItems: 'center', justifyContent: 'center' },
});
