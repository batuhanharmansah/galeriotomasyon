import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { ListRow, listDivider } from '../components/ListRow';
import { Empty } from '../components/Empty';
import { ErrorBanner } from '../components/ErrorBanner';
import { useResource } from '../hooks/useResource';
import { listAuditLogs, type AuditLog } from '../api';
import { palette, radius, spacing, typography } from '../theme';

export function ActivityScreen() {
  const { data, loading, refreshing, error, reload } = useResource((token, tid) => listAuditLogs(token, tid, 1));
  const items = data?.data ?? [];

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <Header title="Aktivite günlüğü" subtitle={`Son ${items.length} olay`} />
      <ErrorBanner message={error} />

      {loading && items.length === 0 ? (
        <View style={styles.loader}>
          <ActivityIndicator color={palette.brandGlow} />
        </View>
      ) : items.length === 0 ? (
        <Card>
          <Empty title="Kayıt yok" iconName="time-outline" />
        </Card>
      ) : (
        <Card padded={false}>
          {items.map((a, idx) => (
            <View key={a.id}>
              <Row a={a} />
              {idx < items.length - 1 ? <View style={listDivider} /> : null}
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}

function Row({ a }: { a: AuditLog }) {
  const time = a.created_at ? new Date(a.created_at).toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
  return (
    <ListRow
      leading={
        <View style={styles.iconCircle}>
          <Ionicons name="pulse-outline" size={20} color={palette.info} />
        </View>
      }
      title={a.label ?? a.action}
      subtitle={a.user_name ?? 'Sistem'}
      right={<Text style={styles.time}>{time}</Text>}
    />
  );
}

const styles = StyleSheet.create({
  loader: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  iconCircle: {
    width: 40, height: 40, borderRadius: radius.md,
    backgroundColor: 'rgba(56,189,248,0.18)',
    alignItems: 'center', justifyContent: 'center',
  },
  time: { ...typography.caption, color: palette.textMuted, fontWeight: '500' },
});
