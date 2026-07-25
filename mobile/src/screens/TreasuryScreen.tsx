import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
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
import { useResource } from '../hooks/useResource';
import { useAuth } from '../auth/AuthContext';
import { createTreasuryAccount, listTreasuryAccounts, type TreasuryAccount } from '../api';
import { TREASURY_TYPE_LABELS, labelOf } from '../labels';
import type { MoreStackParamList } from '../navigation/types';
import { palette, radius, spacing, typography } from '../theme';

const balanceOf = (a: TreasuryAccount): number => Number(a.current_balance ?? a.balance ?? 0);
type Nav = NativeStackNavigationProp<MoreStackParamList, 'Treasury'>;

export function TreasuryScreen() {
  const navigation = useNavigation<Nav>();
  const { token, tenantId, hasPermission } = useAuth();
  const canManage = hasPermission('treasury.manage');
  const [createOpen, setCreateOpen] = useState(false);
  const { data, loading, refreshing, error, reload } = useResource((t, tid) => listTreasuryAccounts(t, tid));
  const items = data?.data ?? [];
  const total = items.reduce((acc, a) => acc + balanceOf(a), 0);

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <Header
        title="Kasa & banka"
        subtitle={`${items.length} hesap · toplam ${formatMoney(total)} ₺`}
        right={canManage ? <HeaderActionButton label="Hesap ekle" onPress={() => setCreateOpen(true)} /> : undefined}
      />
      <ErrorBanner message={error} />

      {loading && items.length === 0 ? (
        <View style={styles.loader}>
          <ActivityIndicator color={palette.brandGlow} />
        </View>
      ) : items.length === 0 ? (
        <Card>
          <Empty title="Hesap yok" iconName="wallet-outline" />
        </Card>
      ) : (
        <Card padded={false}>
          {items.map((a, idx) => (
            <View key={a.id}>
              <AccountRow a={a} onPress={() => navigation.navigate('TreasuryDetail', { id: a.id, name: a.name })} />
              {idx < items.length - 1 ? <View style={listDivider} /> : null}
            </View>
          ))}
        </Card>
      )}

      <CreateAccountSheet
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

function AccountRow({ a, onPress }: { a: TreasuryAccount; onPress: () => void }) {
  const icon = a.type === 'bank' ? 'business-outline' : a.type === 'pos' ? 'card-outline' : 'cash-outline';
  const bal = balanceOf(a);
  const subtitle = [a.bank_name, a.iban, a.currency ?? 'TRY'].filter(Boolean).join(' · ');
  return (
    <ListRow
      onPress={onPress}
      leading={
        <View style={styles.iconCircle}>
          <Ionicons name={icon as keyof typeof Ionicons.glyphMap} size={22} color={palette.info} />
        </View>
      }
      title={a.name}
      subtitle={subtitle}
      right={
        <View style={{ alignItems: 'flex-end', gap: 6 }}>
          <Text style={[styles.balance, { color: bal < 0 ? palette.danger : palette.textStrong }]}>
            {formatMoney(bal)} ₺
          </Text>
          <Badge label={labelOf(TREASURY_TYPE_LABELS, a.type)} bg="rgba(56,189,248,0.18)" fg="#7dd3fc" />
        </View>
      }
    />
  );
}

function CreateAccountSheet({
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
  const [type, setType] = useState('cash');
  const [name, setName] = useState('');
  const [bankName, setBankName] = useState('');
  const [iban, setIban] = useState('');
  const [opening, setOpening] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setType('cash');
    setName('');
    setBankName('');
    setIban('');
    setOpening('');
    setSaving(false);
  }, [visible]);

  const submit = useCallback(async () => {
    if (!token || !tenantId) return;
    if (!name.trim()) {
      Alert.alert('Eksik bilgi', 'Hesap adı zorunludur.');
      return;
    }
    setSaving(true);
    try {
      await createTreasuryAccount(token, tenantId, {
        type,
        name: name.trim(),
        bank_name: bankName.trim() || null,
        iban: iban.trim() || null,
        opening_balance: opening ? parseFloat(opening) : 0,
      });
      onSaved();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }, [token, tenantId, type, name, bankName, iban, opening, onSaved]);

  return (
    <FormSheet visible={visible} title="Hesap ekle" onClose={onClose} onSave={submit} saving={saving}>
      <EnumPicker label="Tür" value={type} options={{ cash: 'Kasa', bank: 'Banka' }} onChange={setType} />
      <LabeledInput label="Hesap adı *" value={name} onChangeText={setName} placeholder="Örn. Merkez Kasa" />
      {type === 'bank' ? (
        <>
          <LabeledInput label="Banka" value={bankName} onChangeText={setBankName} placeholder="—" />
          <LabeledInput label="IBAN" value={iban} onChangeText={setIban} placeholder="—" autoCapitalize="characters" />
        </>
      ) : null}
      <LabeledInput label="Açılış bakiyesi (₺)" value={opening} onChangeText={setOpening} placeholder="0" keyboardType="decimal-pad" />
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  loader: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  iconCircle: {
    width: 40, height: 40, borderRadius: radius.md,
    backgroundColor: 'rgba(56,189,248,0.18)',
    alignItems: 'center', justifyContent: 'center',
  },
  balance: { ...typography.bodyStrong, fontVariant: ['tabular-nums'] },
});
