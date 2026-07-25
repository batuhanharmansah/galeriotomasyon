import { StyleSheet, Text, type TextStyle } from 'react-native';
import { palette, typography } from '../theme';

type Props = {
  value: number | string | null | undefined;
  currency?: string;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'default' | 'success' | 'danger' | 'muted';
  style?: TextStyle | TextStyle[];
};

/** Para biçimlendirici. null/undefined → tire. TR yerel format. */
export function formatMoney(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  const n = typeof value === 'string' ? Number(value) : value;
  if (Number.isNaN(n)) return '—';
  return n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatInt(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  const n = typeof value === 'string' ? Number(value) : value;
  if (Number.isNaN(n)) return '—';
  return n.toLocaleString('tr-TR', { maximumFractionDigits: 0 });
}

export function MoneyText({ value, currency = '₺', size = 'md', tone = 'default', style }: Props) {
  const text = formatMoney(value);
  const show = text === '—' ? '—' : `${text} ${currency}`;
  return <Text style={[styles.base, sizes[size], tones[tone], style]}>{show}</Text>;
}

const styles = StyleSheet.create({
  base: { fontVariant: ['tabular-nums'] },
});

const sizes = {
  sm: { ...typography.bodyStrong, color: palette.text },
  md: { ...typography.money, color: palette.text },
  lg: { ...typography.moneyLarge, color: palette.textStrong },
} as const;

const tones = {
  default: { color: palette.text },
  success: { color: palette.success },
  danger: { color: palette.danger },
  muted: { color: palette.textMuted },
} as const;
