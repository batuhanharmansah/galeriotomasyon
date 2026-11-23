import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Screen } from '../components/Screen';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { ListRow, listDivider } from '../components/ListRow';
import { Badge } from '../components/Badge';
import { Empty } from '../components/Empty';
import { ErrorBanner } from '../components/ErrorBanner';
import { formatMoney } from '../components/MoneyText';
import { FormSheet, HeaderActionButton, LabeledInput, EnumPicker } from '../components/FormSheet';
import { LoadMoreFooter } from '../components/LoadMoreFooter';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { usePaginatedResource } from '../hooks/usePaginatedResource';
import { useAuth } from '../auth/AuthContext';
import { createContact, listContacts, type Contact } from '../api';
import { CONTACT_TYPE_BADGE, CONTACT_TYPE_LABELS, labelOf } from '../labels';
import type { ContactsStackParamList } from '../navigation/types';
import { palette, radius, spacing, typography } from '../theme';

type Filter = 'all' | 'customer' | 'supplier';
type Nav = NativeStackNavigationProp<ContactsStackParamList, 'ContactsList'>;

export function ContactsScreen() {
  const navigation = useNavigation<Nav>();
  const { token, tenantId, hasPermission } = useAuth();
  const canManage = hasPermission('contacts.manage');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const debouncedQuery = useDebouncedValue(query, 350);
  const {
    items,
    total,
    loading,
    refreshing,
    loadingMore,
    loadMoreError,
    error,
    loadMore,
    retryLoadMore,
    reload,
  } = usePaginatedResource(
    (t, tid, page) =>
      listContacts(t, tid, { ...page, q: debouncedQuery, filters: { type: filter === 'all' ? undefined : filter } }),
    [debouncedQuery, filter],
  );

  return (
    <Screen refreshing={refreshing} onRefresh={reload} onEndReached={loadMore}>
      <Header
        title="Cariler"
        subtitle={`${total ?? items.length} kayıt`}
        right={canManage ? <HeaderActionButton label="Ekle" onPress={() => setCreateOpen(true)} /> : undefined}
      />
      <ErrorBanner message={error} />

      <View style={styles.searchRow}>
        <Ionicons name="search" size={18} color={palette.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Ad, telefon, e-posta ara…"
          placeholderTextColor={palette.textSubtle}
          style={styles.searchInput}
        />
      </View>

      <View style={styles.filters}>
        <Chip label="Tümü" active={filter === 'all'} onPress={() => setFilter('all')} />
        <Chip label="Müşteriler" active={filter === 'customer'} onPress={() => setFilter('customer')} />
        <Chip label="Tedarikçiler" active={filter === 'supplier'} onPress={() => setFilter('supplier')} />
      </View>

      {loading && items.length === 0 ? (
        <View style={styles.loader}>
          <ActivityIndicator color={palette.brandGlow} />
        </View>
      ) : items.length === 0 ? (
        <Card>
          <Empty title="Cari bulunamadı" iconName="people-outline" />
        </Card>
      ) : (
        <Card padded={false}>
          {items.map((c, idx) => (
            <View key={c.id}>
              <ContactRow c={c} onPress={() => navigation.navigate('ContactDetail', { id: c.id, name: c.name })} />
              {idx < items.length - 1 ? <View style={listDivider} /> : null}
            </View>
          ))}
        </Card>
      )}
      <LoadMoreFooter loading={loadingMore} error={loadMoreError} onRetry={retryLoadMore} />

      <CreateContactSheet
        visible={createOpen}
        onClose={() => setCreateOpen(false)}
        onSaved={() => {
          setCreateOpen(false);
          void reload();
        }}
        token={token}
        tenantId={tenantId}
      />
    </Screen>
  );
}

function ContactRow({ c, onPress }: { c: Contact; onPress: () => void }) {
  const bg = CONTACT_TYPE_BADGE[c.type] ?? { bg: 'rgba(148,163,184,0.2)', fg: '#cbd5e1' };
  const bal = Number(c.balance ?? 0);
  const tone = bal > 0 ? palette.success : bal < 0 ? palette.danger : palette.textMuted;
  const sub = [c.phone, c.email].filter(Boolean).join(' · ') || undefined;
  return (
    <ListRow
      onPress={onPress}
      leading={
        <View style={styles.iconCircle}>
          <Ionicons name="person" size={20} color={palette.brandGlow} />
        </View>
      }
      title={c.name}
      subtitle={sub}
      right={
        <View style={{ alignItems: 'flex-end', gap: 6 }}>
          <Text style={[styles.balance, { color: tone }]}>
            {bal > 0 ? '+' : ''}{formatMoney(bal)} ₺
          </Text>
          <Badge label={labelOf(CONTACT_TYPE_LABELS, c.type)} bg={bg.bg} fg={bg.fg} />
        </View>
      }
    />
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && { opacity: 0.85 }]}>
      <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>{label}</Text>
    </Pressable>
  );
}

function CreateContactSheet({
  visible,
  onClose,
  onSaved,
  token,
  tenantId,
}: {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
  token: string | null;
  tenantId: number | null;
}) {
  const [type, setType] = useState('customer');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [taxId, setTaxId] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const reset = useCallback(() => {
    setType('customer');
    setName('');
    setPhone('');
    setEmail('');
    setTaxId('');
    setNotes('');
    setSaving(false);
  }, []);

  const submit = useCallback(async () => {
    if (!token || !tenantId) return;
    if (!name.trim()) {
      Alert.alert('Eksik bilgi', 'Ad zorunludur.');
      return;
    }
    setSaving(true);
    try {
      await createContact(token, tenantId, {
        type,
        name: name.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        tax_id: taxId.trim() || null,
        notes: notes.trim() || null,
      });
      reset();
      onSaved();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }, [token, tenantId, type, name, phone, email, taxId, notes, reset, onSaved]);

  return (
    <FormSheet visible={visible} title="Cari ekle" onClose={onClose} onSave={submit} saving={saving}>
      <EnumPicker label="Tür" value={type} options={CONTACT_TYPE_LABELS} onChange={setType} />
      <LabeledInput label="Ad *" value={name} onChangeText={setName} placeholder="Kişi/kurum adı" />
      <LabeledInput label="Telefon" value={phone} onChangeText={setPhone} placeholder="—" keyboardType="phone-pad" />
      <LabeledInput label="E-posta" value={email} onChangeText={setEmail} placeholder="—" keyboardType="email-address" autoCapitalize="none" />
      <LabeledInput label="Vergi no" value={taxId} onChangeText={setTaxId} placeholder="—" />
      <LabeledInput label="Not" value={notes} onChangeText={setNotes} placeholder="—" multiline />
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
  },
  searchInput: { flex: 1, color: palette.textStrong, fontSize: 15, paddingVertical: 10 },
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
  loader: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  iconCircle: {
    width: 40, height: 40, borderRadius: radius.md, backgroundColor: 'rgba(99,102,241,0.18)',
    alignItems: 'center', justifyContent: 'center',
  },
  balance: { ...typography.bodyStrong, fontVariant: ['tabular-nums'] },
});
