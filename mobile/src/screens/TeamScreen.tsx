import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { ListRow, listDivider } from '../components/ListRow';
import { Badge } from '../components/Badge';
import { Empty } from '../components/Empty';
import { ErrorBanner } from '../components/ErrorBanner';
import { FormSheet } from '../components/FormSheet';
import { useResource } from '../hooks/useResource';
import { useAuth } from '../auth/AuthContext';
import { listTenantMembers, updateTenantMemberPermissions, type TenantMember } from '../api';
import { PERMISSION_GROUPS, ROLE_LABELS, labelOf } from '../labels';
import { palette, radius, spacing } from '../theme';

export function TeamScreen() {
  const { token, tenantId, hasPermission } = useAuth();
  const canManage = hasPermission('users.manage');
  const { data, loading, refreshing, error, reload } = useResource((t, tid) => listTenantMembers(t, tid));
  const members = data?.members ?? [];
  const grantable = data?.grantable_permissions ?? [];

  const [editing, setEditing] = useState<TenantMember | null>(null);

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <Header title="Ekip & yetkiler" subtitle={`${members.length} kullanıcı`} />
      <ErrorBanner message={error} />

      {loading && members.length === 0 ? (
        <View style={styles.loader}>
          <ActivityIndicator color={palette.brandGlow} />
        </View>
      ) : members.length === 0 ? (
        <Card>
          <Empty title="Kullanıcı yok" iconName="shield-outline" />
        </Card>
      ) : (
        <Card padded={false}>
          {members.map((m, idx) => (
            <View key={m.id}>
              <Row m={m} onPress={canManage ? () => setEditing(m) : undefined} />
              {idx < members.length - 1 ? <View style={listDivider} /> : null}
            </View>
          ))}
        </Card>
      )}

      <PermissionsSheet
        visible={!!editing}
        member={editing}
        grantable={grantable}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          void reload();
        }}
        token={token}
        tenantId={tenantId}
      />
    </Screen>
  );
}

function Row({ m, onPress }: { m: TenantMember; onPress?: () => void }) {
  const roles = (m.roles ?? []).map((r) => labelOf(ROLE_LABELS, r));
  return (
    <ListRow
      onPress={onPress}
      leading={
        <View style={styles.iconCircle}>
          <Ionicons name="shield-checkmark-outline" size={20} color={palette.brandGlow} />
        </View>
      }
      title={m.name}
      subtitle={m.email}
      right={
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, justifyContent: 'flex-end', maxWidth: 180 }}>
          {roles.length === 0 ? (
            <Text style={{ color: palette.textMuted, fontSize: 12 }}>Rol yok</Text>
          ) : (
            roles.map((r) => (
              <Badge key={r} label={r} bg="rgba(139,92,246,0.22)" fg="#c4b5fd" />
            ))
          )}
        </View>
      }
    />
  );
}

function PermissionsSheet({
  visible,
  member,
  grantable,
  onClose,
  onSaved,
  token,
  tenantId,
}: {
  visible: boolean;
  member: TenantMember | null;
  grantable: string[];
  onClose: () => void;
  onSaved: () => void;
  token: string | null;
  tenantId: number | null;
}) {
  const isOwner = (member?.roles ?? []).includes('owner');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!member) return;
    setSelected(new Set(member.direct_permissions ?? []));
    setSaving(false);
  }, [member]);

  const toggle = useCallback((key: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const submit = useCallback(async () => {
    if (!token || !tenantId || !member) return;
    setSaving(true);
    try {
      await updateTenantMemberPermissions(token, tenantId, member.id, Array.from(selected));
      onSaved();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Yetkiler kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }, [token, tenantId, member, selected, onSaved]);

  const grantableSet = new Set(grantable);

  return (
    <FormSheet
      visible={visible}
      title={member ? `${member.name} — yetkiler` : 'Yetkiler'}
      onClose={onClose}
      onSave={isOwner ? undefined : submit}
      saving={saving}
      maxHeight="90%"
    >
      {isOwner ? (
        <Text style={styles.ownerNote}>
          Sahip (owner) rolündeki kullanıcıların yetkileri rol üzerinden tanımlıdır; buradan değiştirilemez.
        </Text>
      ) : (
        PERMISSION_GROUPS.map((group) => {
          const rows = group.permissions.filter((p) => grantableSet.has(p.key));
          if (rows.length === 0) return null;
          return (
            <View key={group.title} style={{ gap: 6 }}>
              <Text style={styles.groupTitle}>{group.title}</Text>
              {rows.map((p) => {
                const checked = selected.has(p.key);
                return (
                  <Pressable
                    key={p.key}
                    onPress={() => toggle(p.key)}
                    style={({ pressed }) => [styles.permRow, pressed && { opacity: 0.8 }]}
                  >
                    <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                      {checked ? <Ionicons name="checkmark" size={14} color="#fff" /> : null}
                    </View>
                    <Text style={styles.permLabel}>{p.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          );
        })
      )}
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  loader: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  iconCircle: {
    width: 40, height: 40, borderRadius: radius.md,
    backgroundColor: 'rgba(139,92,246,0.22)',
    alignItems: 'center', justifyContent: 'center',
  },
  ownerNote: { color: palette.textMuted, fontSize: 13, lineHeight: 20 },
  groupTitle: { color: palette.textMuted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 4 },
  permRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 6 },
  checkbox: {
    width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: palette.surfaceBorderStrong,
    alignItems: 'center', justifyContent: 'center', backgroundColor: palette.bgSoft,
  },
  checkboxChecked: { backgroundColor: palette.brand, borderColor: palette.brand },
  permLabel: { color: palette.textStrong, fontSize: 14, fontWeight: '500', flex: 1 },
});
