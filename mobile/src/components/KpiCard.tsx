import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import { gradients, palette, radius, shadow, spacing, typography } from '../theme';
import { formatMoney } from './MoneyText';

type Variant = keyof Pick<typeof gradients, 'kpiPrimary' | 'kpiSuccess' | 'kpiDanger' | 'kpiInfo'>;

type Props = {
  label: string;
  value: number | string | null | undefined;
  suffix?: string;
  variant?: Variant;
  hint?: string;
  /** Sayıyı formatla (para gibi). false ise değeri olduğu gibi göster. */
  formatAsMoney?: boolean;
};

export function KpiCard({ label, value, suffix = '₺', variant = 'kpiPrimary', hint, formatAsMoney = true }: Props) {
  const shown =
    value === null || value === undefined
      ? '—'
      : formatAsMoney
        ? `${formatMoney(value)} ${suffix}`
        : String(value);
  return (
    <LinearGradient
      colors={gradients[variant] as unknown as [string, string, ...string[]]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.wrap}
    >
      <View style={styles.inner}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
          {shown}
        </Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: radius.xl,
    overflow: 'hidden',
    ...shadow.soft,
  },
  inner: {
    padding: spacing.lg,
    gap: 6,
    minHeight: 96,
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    borderRadius: radius.xl,
  },
  label: { ...typography.overline, color: 'rgba(255,255,255,0.75)' },
  value: { ...typography.moneyLarge, color: '#fff', fontVariant: ['tabular-nums'] },
  hint: { ...typography.caption, color: 'rgba(255,255,255,0.7)', fontWeight: '500' },
});
