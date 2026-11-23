import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { ListRow, listDivider } from '../components/ListRow';
import { Empty } from '../components/Empty';
import { ErrorBanner } from '../components/ErrorBanner';
import { FormSheet, HeaderActionButton, LabeledInput } from '../components/FormSheet';
import { LoadMoreFooter } from '../components/LoadMoreFooter';
import { usePaginatedResource } from '../hooks/usePaginatedResource';
import { useAuth } from '../auth/AuthContext';
import { createPartner, deletePartner, listPartners, updatePartner, type Partner, type PartnerInput } from '../api';
import { palette, radius, spacing, typography } from '../theme';

export function PartnersScreen() {
  const { token, tenantId, hasPermission } = useAuth();
  const canManage = hasPermission('partners.manage');
  const canFin = hasPermission('financials.view');
  const {
    items,
    total: totalCount,
    loading,
    refreshing,
    loadingMore,
    loadMoreError,
    error,
    loadMore,
    retryLoadMore,
    reload,
  } = usePaginatedResource((t, tid, page) => listPartners(t, tid, page));

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Partner | null>(null);

  const openCreate = useCallback(() => {
    setEditing(null);
    setSheetOpen(true);
  }, []);

  const openEdit = useCallback((p: Partner) => {
    setEditing(p);
    setSheetOpen(true);
  }, []);

  return (
    <Screen refreshing={refreshing} onRefresh={reload} onEndReached={loadMore}>
      <Header
        title="Ortaklar"
        subtitle={`${totalCount ?? items.length} ortak`}
        right={canManage ? <HeaderActionButton label="Ekle" onPress={openCreate} /> : undefined}
      />
      <ErrorBanner message={error} />

      {loading && items.length === 0 ? (
        <View style={styles.loader}>
          <ActivityIndicator color={palette.brandGlow} />
        </View>
      ) : items.length === 0 ? (
        <Card>
          <Empty title="Ortak yok" iconName="people-outline" />
        </Card>
      ) : (
        <Card padded={false}>
          {items.map((p, idx) => (
            <View key={p.id}>
              <Row p={p} onPress={canManage ? () => openEdit(p) : undefined} />
              {idx < items.length - 1 ? <View style={listDivider} /> : null}
            </View>
          ))}
        </Card>
      )}
      <LoadMoreFooter loading={loadingMore} error={loadMoreError} onRetry={retryLoadMore} />

      <PartnerFormSheet
        visible={sheetOpen}
        partner={editing}
        canFin={canFin}
        onClose={() => setSheetOpen(false)}
        onSaved={() => {
          setSheetOpen(false);
          void reload();
        }}
        token={token}
        tenantId={tenantId}
      />
    </Screen>
  );
}

function Row({ p, onPress }: { p: Partner; onPress?: () => void }) {
  const share = p.share_percent != null ? `%${p.share_percent}` : undefined;
  return (
    <ListRow
      onPress={onPress}
      leading={
        <View style={styles.iconCircle}>
          <Ionicons name="people-outline" size={22} color={palette.brandGlow} />
        </View>
      }
      title={p.name}
      subtitle={[p.phone, p.email, p.notes].filter(Boolean).join(' · ') || undefined}
      right={share ? <Text style={styles.share}>{share}</Text> : undefined}
    />
  );
}

function PartnerFormSheet({
  visible,
  partner,
  canFin,
  onClose,
  onSaved,
  token,
  tenantId,
}: {
  visible: boolean;
  partner: Partner | null;
  canFin: boolean;
  onClose: () => void;
  onSaved: () => void;
  token: string | null;
  tenantId: number | null;
}) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [sharePercent, setSharePercent] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setName(partner?.name ?? '');
    setPhone(partner?.phone ?? '');
    setEmail(partner?.email ?? '');
    setSharePercent(partner?.share_percent != null ? String(partner.share_percent) : '');
    setNotes(partner?.notes ?? '');
    setSaving(false);
    setDeleting(false);
  }, [visible, partner]);

  const submit = useCallback(async () => {
    if (!token || !tenantId) return;
    if (!name.trim()) {
      Alert.alert('Eksik bilgi', 'Ad zorunludur.');
      return;
    }
    const body: PartnerInput = {
      name: name.trim(),
      phone: phone.trim() || null,
      email: email.trim() || null,
      notes: notes.trim() || null,
    };
    if (canFin) {
      body.share_percent = sharePercent ? parseFloat(sharePercent) : null;
    }
    setSaving(true);
    try {
      if (partner) {
        await updatePartner(token, tenantId, partner.id, body);
      } else {
        await createPartner(token, tenantId, body);
      }
      onSaved();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }, [token, tenantId, name, phone, email, notes, sharePercent, canFin, partner, onSaved]);

  const remove = useCallback(() => {
    if (!token || !tenantId || !partner) return;
    Alert.alert('Sil', `${partner.name} silinsin mi?`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            await deletePartner(token, tenantId, partner.id);
            onSaved();
          } catch (e) {
            Alert.alert('Hata', e instanceof Error ? e.message : 'Silinemedi.');
          } finally {
            setDeleting(false);
          }
        },
      },
    ]);
  }, [token, tenantId, partner, onSaved]);

  return (
    <FormSheet
      visible={visible}
      title={partner ? 'Ortağı düzenle' : 'Ortak ekle'}
      onClose={onClose}
      onSave={submit}
      saving={saving}
      onDelete={partner ? remove : undefined}
      deleting={deleting}
      deleteLabel="Ortağı sil"
    >
      <LabeledInput label="Ad *" value={name} onChangeText={setName} placeholder="Ortak adı" />
      <LabeledInput label="Telefon" value={phone} onChangeText={setPhone} placeholder="—" keyboardType="phone-pad" />
      <LabeledInput label="E-posta" value={email} onChangeText={setEmail} placeholder="—" keyboardType="email-address" autoCapitalize="none" />
      {canFin ? (
        <LabeledInput label="Pay (%)" value={sharePercent} onChangeText={setSharePercent} placeholder="0" keyboardType="decimal-pad" />
      ) : null}
      <LabeledInput label="Not" value={notes} onChangeText={setNotes} placeholder="—" multiline />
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
  share: { ...typography.bodyStrong, color: palette.brandGlow, fontVariant: ['tabular-nums'] },
});
