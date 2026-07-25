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
import { formatMoney } from '../components/MoneyText';
import { ChipSelect, FormSheet, HeaderActionButton, LabeledInput, EnumPicker } from '../components/FormSheet';
import { useResource } from '../hooks/useResource';
import { useAuth } from '../auth/AuthContext';
import {
  createRecurringTransaction,
  deleteRecurringTransaction,
  listRecurringTransactions,
  listTreasuryAccounts,
  type RecurringTransaction,
  type RecurringTransactionInput,
} from '../api';
import { palette, radius, spacing, typography } from '../theme';

const FREQUENCY_LABELS: Record<string, string> = {
  once: 'Tek seferlik (ileri tarihli)',
  daily: 'Günlük',
  weekly: 'Haftalık',
  monthly: 'Aylık',
  yearly: 'Yıllık',
};

export function RecurringTransactionsScreen() {
  const { token, tenantId, hasPermission } = useAuth();
  const canManage = hasPermission('treasury.manage');
  const [sheetOpen, setSheetOpen] = useState(false);
  const { data, loading, refreshing, error, reload } = useResource((t, tid) => listRecurringTransactions(t, tid));
  const { data: accountsRes } = useResource((t, tid) => listTreasuryAccounts(t, tid));
  const items = data?.data ?? [];

  const remove = useCallback(
    (rt: RecurringTransaction) => {
      if (!token || !tenantId) return;
      Alert.alert('Sil', `"${rt.name}" silinsin mi?`, [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteRecurringTransaction(token, tenantId, rt.id);
              void reload();
            } catch (e) {
              Alert.alert('Hata', e instanceof Error ? e.message : 'Silinemedi.');
            }
          },
        },
      ]);
    },
    [token, tenantId, reload],
  );

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <Header
        title="Yenilenen & İleri Tarihli İşlemler"
        subtitle={`${items.length} kayıt`}
        right={canManage ? <HeaderActionButton label="Ekle" onPress={() => setSheetOpen(true)} /> : undefined}
      />
      <ErrorBanner message={error} />

      {loading && items.length === 0 ? (
        <View style={styles.loader}>
          <ActivityIndicator color={palette.brandGlow} />
        </View>
      ) : items.length === 0 ? (
        <Card>
          <Empty title="Kayıt yok" hint="Kira gibi tekrar eden ya da ileride tek seferlik gerçekleşecek işlemleri buradan planlayın." iconName="repeat-outline" />
        </Card>
      ) : (
        <Card padded={false}>
          {items.map((rt, idx) => (
            <View key={rt.id}>
              <Row rt={rt} canManage={canManage} onDelete={() => remove(rt)} />
              {idx < items.length - 1 ? <View style={listDivider} /> : null}
            </View>
          ))}
        </Card>
      )}

      <CreateSheet
        visible={sheetOpen}
        accounts={accountsRes?.data ?? []}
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

function Row({ rt, canManage, onDelete }: { rt: RecurringTransaction; canManage: boolean; onDelete: () => void }) {
  const isIn = rt.direction === 'in';
  const nextDate = rt.next_run_at ? new Date(rt.next_run_at).toLocaleDateString('tr-TR') : '';
  return (
    <ListRow
      leading={
        <View style={[styles.iconCircle, { backgroundColor: isIn ? 'rgba(34,211,165,0.18)' : 'rgba(248,113,113,0.18)' }]}>
          <Ionicons name={rt.frequency === 'once' ? 'calendar-outline' : 'repeat'} size={20} color={isIn ? palette.success : palette.danger} />
        </View>
      }
      title={rt.name}
      subtitle={[rt.treasury_account?.name, FREQUENCY_LABELS[rt.frequency] ?? rt.frequency, `Sıradaki: ${nextDate}`].filter(Boolean).join(' · ')}
      right={
        <View style={{ alignItems: 'flex-end', gap: 6 }}>
          <Text style={[styles.amount, { color: isIn ? palette.success : palette.danger }]}>
            {isIn ? '+' : '-'}{formatMoney(rt.amount)} ₺
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Badge label={rt.is_active ? 'Aktif' : 'Durduruldu'} bg={rt.is_active ? 'rgba(34,211,165,0.18)' : 'rgba(148,163,184,0.2)'} fg={rt.is_active ? '#34d399' : '#cbd5e1'} />
            {canManage ? (
              <Pressable onPress={onDelete} hitSlop={8} accessibilityLabel="Sil">
                <Ionicons name="trash-outline" size={18} color="#fca5a5" />
              </Pressable>
            ) : null}
          </View>
        </View>
      }
    />
  );
}

function CreateSheet({
  visible,
  accounts,
  onClose,
  onSaved,
  token,
  tenantId,
}: {
  visible: boolean;
  accounts: Array<{ id: number; name: string }>;
  onClose: () => void;
  onSaved: () => void;
  token: string | null;
  tenantId: number | null;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [treasuryAccountId, setTreasuryAccountId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [direction, setDirection] = useState<'in' | 'out'>('out');
  const [amount, setAmount] = useState('');
  const [frequency, setFrequency] = useState<'once' | 'daily' | 'weekly' | 'monthly' | 'yearly'>('monthly');
  const [dayOfMonth, setDayOfMonth] = useState('1');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setTreasuryAccountId(accounts[0]?.id ?? null);
    setName('');
    setDirection('out');
    setAmount('');
    setFrequency('monthly');
    setDayOfMonth('1');
    setStartDate(today);
    setEndDate('');
    setDescription('');
    setSaving(false);
  }, [visible, accounts, today]);

  const submit = useCallback(async () => {
    if (!token || !tenantId) return;
    const num = parseFloat(amount.replace(',', '.'));
    if (!treasuryAccountId || !name.trim() || !startDate || Number.isNaN(num) || num <= 0) {
      Alert.alert('Eksik bilgi', 'Hesap, işlem adı, başlangıç tarihi ve pozitif bir tutar giriniz.');
      return;
    }
    const body: RecurringTransactionInput = {
      treasury_account_id: treasuryAccountId,
      name: name.trim(),
      direction,
      amount: num,
      frequency,
      day_of_month: frequency === 'monthly' ? parseInt(dayOfMonth || '1', 10) : null,
      start_date: startDate,
      end_date: endDate || null,
      description: description.trim() || null,
    };
    setSaving(true);
    try {
      await createRecurringTransaction(token, tenantId, body);
      onSaved();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }, [token, tenantId, treasuryAccountId, name, direction, amount, frequency, dayOfMonth, startDate, endDate, description, onSaved]);

  return (
    <FormSheet visible={visible} title="Yenilenen/ileri tarihli işlem ekle" onClose={onClose} onSave={submit} saving={saving}>
      <ChipSelect label="Hesap *" value={treasuryAccountId} options={accounts.map((a) => ({ value: a.id, label: a.name }))} onChange={(v) => setTreasuryAccountId(v as number | null)} />
      <LabeledInput label="İşlem adı *" value={name} onChangeText={setName} placeholder="Örn. Ofis kirası" />
      <EnumPicker label="Yön" value={direction} options={{ in: 'Giriş', out: 'Çıkış' }} onChange={(v) => setDirection(v as 'in' | 'out')} />
      <LabeledInput label="Tutar (₺) *" value={amount} onChangeText={setAmount} placeholder="0" keyboardType="decimal-pad" />
      <EnumPicker label="Tekrar sıklığı" value={frequency} options={FREQUENCY_LABELS} onChange={(v) => setFrequency(v as typeof frequency)} />
      {frequency === 'monthly' ? (
        <LabeledInput label="Ayın kaçıncı günü" value={dayOfMonth} onChangeText={setDayOfMonth} placeholder="1" keyboardType="number-pad" />
      ) : null}
      <LabeledInput label={frequency === 'once' ? 'İşlem tarihi *' : 'Başlangıç tarihi *'} value={startDate} onChangeText={setStartDate} placeholder={today} />
      {frequency !== 'once' ? (
        <LabeledInput label="Bitiş tarihi (opsiyonel)" value={endDate} onChangeText={setEndDate} placeholder="Süresiz" />
      ) : null}
      <LabeledInput label="Açıklama" value={description} onChangeText={setDescription} placeholder="—" multiline />
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  loader: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  iconCircle: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  amount: { ...typography.bodyStrong, fontVariant: ['tabular-nums'] },
});
