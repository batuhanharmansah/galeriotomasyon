import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { ListRow, listDivider } from '../components/ListRow';
import { Empty } from '../components/Empty';
import { ErrorBanner } from '../components/ErrorBanner';
import { formatMoney } from '../components/MoneyText';
import { useResource } from '../hooks/useResource';
import { getExchangeRates } from '../api';
import { palette, radius, spacing } from '../theme';

const CURRENCY_NAMES: Record<string, string> = {
  USD: 'Amerikan Doları',
  EUR: 'Euro',
  GBP: 'İngiliz Sterlini',
  JPY: 'Japon Yeni',
  CHF: 'İsviçre Frangı',
};

export function ExchangeRatesScreen() {
  const { data, loading, refreshing, error, reload } = useResource((t, tid) => getExchangeRates(t, tid));
  const rates = data?.rates ?? [];

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <Header
        title="Döviz Kurları"
        subtitle={data?.updated_at ? `Son güncelleme: ${new Date(data.updated_at).toLocaleString('tr-TR')}` : 'TL bazlı güncel kurlar'}
      />
      <ErrorBanner message={error} />

      {loading && rates.length === 0 ? (
        <View style={styles.loader}><ActivityIndicator color={palette.brandGlow} /></View>
      ) : rates.length === 0 ? (
        <Card><Empty title="Kur bilgisi alınamadı" hint="İnternet bağlantınızı kontrol edip yeniden deneyin." iconName="cloud-offline-outline" /></Card>
      ) : (
        <Card padded={false}>
          {rates.map((r, idx) => (
            <View key={r.code}>
              <ListRow
                leading={<View style={styles.iconCircle}><Ionicons name="cash-outline" size={20} color={palette.brandGlow} /></View>}
                title={CURRENCY_NAMES[r.code] ?? r.code}
                subtitle={r.code}
                right={<Text style={styles.amount}>{formatMoney(r.try_equivalent)} ₺</Text>}
              />
              {idx < rates.length - 1 ? <View style={listDivider} /> : null}
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loader: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  iconCircle: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: 'rgba(99,102,241,0.18)', alignItems: 'center', justifyContent: 'center' },
  amount: { fontSize: 15, fontWeight: '700', color: palette.textStrong, fontVariant: ['tabular-nums'] },
});
