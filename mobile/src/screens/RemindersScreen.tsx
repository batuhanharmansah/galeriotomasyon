import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { ListRow, listDivider } from '../components/ListRow';
import { Empty } from '../components/Empty';
import { ErrorBanner } from '../components/ErrorBanner';
import { formatMoney } from '../components/MoneyText';
import { useResource } from '../hooks/useResource';
import { getUpcomingDues, type UpcomingDue } from '../api';
import { palette, radius, spacing, typography } from '../theme';

const DAY_OPTIONS = [7, 30, 60, 90];

export function RemindersScreen() {
  const [days, setDays] = useState(30);
  const { data, loading, refreshing, error, reload } = useResource((t, tid) => getUpcomingDues(t, tid, days), [days]);
  const items = data?.items ?? [];

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <Header title="Yaklaşan işler" subtitle={`${items.length} kayıt · önümüzdeki ${days} gün`} />
      <ErrorBanner message={error} />

      <View style={styles.filters}>
        {DAY_OPTIONS.map((d) => (
          <Chip key={d} label={`${d} gün`} active={days === d} onPress={() => setDays(d)} />
        ))}
      </View>

      {loading && items.length === 0 ? (
        <View style={styles.loader}>
          <ActivityIndicator color={palette.brandGlow} />
        </View>
      ) : items.length === 0 ? (
        <Card>
          <Empty
            title="Yaklaşan iş yok"
            hint="Seçili dönemde vadesi gelen sigorta, muayene, taksit veya çek/senet bulunmuyor."
            iconName="checkmark-done-outline"
          />
        </Card>
      ) : (
        <Card padded={false}>
          {items.map((it, idx) => (
            <View key={`${it.kind}-${it.id}-${it.due_date}`}>
              <DueRow item={it} />
              {idx < items.length - 1 ? <View style={listDivider} /> : null}
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}

function DueRow({ item }: { item: UpcomingDue }) {
  const meta = kindMeta(item.kind);
  const daysLeft = daysUntil(item.due_date);
  const subtitle =
    daysLeft == null
      ? undefined
      : daysLeft < 0
        ? `${Math.abs(daysLeft)} gün önce geçti`
        : daysLeft === 0
          ? 'Bugün'
          : `${daysLeft} gün kaldı`;

  return (
    <ListRow
      leading={
        <View style={[styles.iconCircle, { backgroundColor: meta.bg }]}>
          <Ionicons name={meta.icon} size={20} color={meta.color} />
        </View>
      }
      title={item.title}
      subtitle={subtitle}
      right={
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          {item.amount != null ? <Text style={styles.amount}>{formatMoney(item.amount)} ₺</Text> : null}
          <Text style={styles.date}>{formatDate(item.due_date)}</Text>
        </View>
      }
    />
  );
}

function kindMeta(kind: string): { icon: keyof typeof Ionicons.glyphMap; color: string; bg: string } {
  switch (kind) {
    case 'instrument':
      return { icon: 'reader-outline', color: '#fbbf24', bg: 'rgba(251,191,36,0.18)' };
    case 'loan_installment':
      return { icon: 'trending-up-outline', color: '#a78bfa', bg: 'rgba(139,92,246,0.22)' };
    case 'vehicle_compliance':
      return { icon: 'car-sport-outline', color: '#7dd3fc', bg: 'rgba(56,189,248,0.18)' };
    default:
      return { icon: 'alarm-outline', color: palette.textMuted, bg: 'rgba(148,163,184,0.18)' };
  }
}

function daysUntil(iso: string): number | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const startOfToday = new Date(new Date().toDateString()).getTime();
  return Math.round((d.getTime() - startOfToday) / (1000 * 60 * 60 * 24));
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' });
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && { opacity: 0.85 }]}>
      <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  loader: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  filters: { flexDirection: 'row', gap: spacing.sm },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    backgroundColor: palette.surface,
  },
  chipActive: { backgroundColor: palette.brand, borderColor: palette.brandGlow },
  chipLabel: { color: palette.text, fontSize: 13, fontWeight: '600' },
  chipLabelActive: { color: '#fff' },
  iconCircle: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  amount: { ...typography.bodyStrong, color: palette.textStrong, fontVariant: ['tabular-nums'] },
  date: { ...typography.caption, color: palette.textMuted, fontWeight: '500' },
});
