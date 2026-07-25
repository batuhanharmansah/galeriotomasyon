import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { ListRow, listDivider } from '../components/ListRow';
import { Empty } from '../components/Empty';
import { ErrorBanner } from '../components/ErrorBanner';
import { formatMoney } from '../components/MoneyText';
import { ChipSelect, FormSheet, HeaderActionButton, LabeledInput, EnumPicker } from '../components/FormSheet';
import { useResource } from '../hooks/useResource';
import { useAuth } from '../auth/AuthContext';
import { createBudget, deleteBudget, listBudgets, listExpenseCategories, type Budget, type ExpenseCategory } from '../api';
import { palette, radius, spacing, typography } from '../theme';

export function BudgetsScreen() {
  const { token, tenantId, hasPermission } = useAuth();
  const canManage = hasPermission('treasury.manage');
  const [sheetOpen, setSheetOpen] = useState(false);
  const { data, loading, refreshing, error, reload } = useResource((t, tid) => listBudgets(t, tid));
  const { data: catsRes } = useResource((t, tid) => listExpenseCategories(t, tid));
  const categories: ExpenseCategory[] = Array.isArray(catsRes) ? catsRes : (catsRes as { data?: ExpenseCategory[] })?.data ?? [];
  const items = data?.data ?? [];

  const remove = useCallback(
    (b: Budget) => {
      if (!token || !tenantId) return;
      Alert.alert('Sil', `"${b.name}" bütçesi silinsin mi?`, [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Sil', style: 'destructive', onPress: async () => {
          try {
            await deleteBudget(token, tenantId, b.id);
            void reload();
          } catch (e) {
            Alert.alert('Hata', e instanceof Error ? e.message : 'Silinemedi.');
          }
        } },
      ]);
    },
    [token, tenantId, reload],
  );

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <Header title="Bütçe Planlama" subtitle={`${items.length} bütçe`} right={canManage ? <HeaderActionButton label="Ekle" onPress={() => setSheetOpen(true)} /> : undefined} />
      <ErrorBanner message={error} />

      {loading && items.length === 0 ? (
        <View style={styles.loader}><ActivityIndicator color={palette.brandGlow} /></View>
      ) : items.length === 0 ? (
        <Card><Empty title="Bütçe yok" iconName="pie-chart-outline" /></Card>
      ) : (
        <Card padded={false}>
          {items.map((b, idx) => (
            <View key={b.id}>
              <Row b={b} canManage={canManage} onDelete={() => remove(b)} />
              {idx < items.length - 1 ? <View style={listDivider} /> : null}
            </View>
          ))}
        </Card>
      )}

      <CreateSheet
        visible={sheetOpen}
        categories={categories}
        onClose={() => setSheetOpen(false)}
        onSaved={() => { setSheetOpen(false); void reload(); }}
        token={token}
        tenantId={tenantId}
      />
    </Screen>
  );
}

function Row({ b, canManage, onDelete }: { b: Budget; canManage: boolean; onDelete: () => void }) {
  const spent = b.spent != null ? Number(b.spent) : null;
  const amount = b.amount != null ? Number(b.amount) : null;
  const over = spent != null && amount != null && spent > amount;
  return (
    <ListRow
      onPress={canManage ? onDelete : undefined}
      leading={
        <View style={styles.iconCircle}>
          <Ionicons name={b.type === 'income' ? 'trending-up-outline' : 'trending-down-outline'} size={20} color={b.type === 'income' ? palette.success : palette.danger} />
        </View>
      }
      title={b.name}
      subtitle={[b.category?.name, spent != null ? `Gerçekleşen: ${formatMoney(spent)} ₺` : undefined].filter(Boolean).join(' · ')}
      right={
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[styles.amount, over && { color: palette.danger }]}>{amount != null ? `${formatMoney(amount)} ₺` : '—'}</Text>
        </View>
      }
    />
  );
}

function CreateSheet({
  visible, categories, onClose, onSaved, token, tenantId,
}: {
  visible: boolean; categories: ExpenseCategory[]; onClose: () => void; onSaved: () => void; token: string | null; tenantId: number | null;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [name, setName] = useState('');
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [amount, setAmount] = useState('');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setName(''); setType('expense'); setCategoryId(null); setAmount(''); setStartDate(today); setEndDate(''); setSaving(false);
  }, [visible, today]);

  const submit = useCallback(async () => {
    if (!token || !tenantId) return;
    const num = parseFloat(amount.replace(',', '.'));
    if (!name.trim() || !startDate || Number.isNaN(num) || num <= 0) {
      Alert.alert('Eksik bilgi', 'Bütçe adı, başlangıç tarihi ve pozitif bir tutar giriniz.');
      return;
    }
    setSaving(true);
    try {
      await createBudget(token, tenantId, { name: name.trim(), type, expense_category_id: categoryId, amount: num, start_date: startDate, end_date: endDate || null });
      onSaved();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }, [token, tenantId, name, type, categoryId, amount, startDate, endDate, onSaved]);

  return (
    <FormSheet visible={visible} title="Bütçe ekle" onClose={onClose} onSave={submit} saving={saving}>
      <LabeledInput label="Bütçe adı *" value={name} onChangeText={setName} placeholder="Örn. Yakıt gideri" />
      <EnumPicker label="Tür" value={type} options={{ expense: 'Gider Bütçesi', income: 'Gelir Bütçesi' }} onChange={(v) => setType(v as 'income' | 'expense')} />
      {type === 'expense' ? (
        <ChipSelect label="Kategori" value={categoryId} allowClear options={categories.map((c) => ({ value: c.id, label: c.name }))} onChange={(v) => setCategoryId(v as number | null)} />
      ) : null}
      <LabeledInput label="Tutar (₺) *" value={amount} onChangeText={setAmount} placeholder="0" keyboardType="decimal-pad" />
      <LabeledInput label="Başlangıç tarihi *" value={startDate} onChangeText={setStartDate} placeholder={today} />
      <LabeledInput label="Bitiş tarihi (opsiyonel)" value={endDate} onChangeText={setEndDate} placeholder="Süresiz" />
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  loader: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  iconCircle: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: 'rgba(99,102,241,0.18)', alignItems: 'center', justifyContent: 'center' },
  amount: { ...typography.bodyStrong, color: palette.textStrong, fontVariant: ['tabular-nums'] },
});
