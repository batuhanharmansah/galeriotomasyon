import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { ListRow, listDivider } from '../components/ListRow';
import { Empty } from '../components/Empty';
import { ErrorBanner } from '../components/ErrorBanner';
import { Section } from '../components/Section';
import { formatMoney } from '../components/MoneyText';
import { ChipSelect, FormSheet, HeaderActionButton, LabeledInput } from '../components/FormSheet';
import { EntityPickerModal } from '../components/EntityPickerModal';
import { LoadMoreFooter } from '../components/LoadMoreFooter';
import { useResource } from '../hooks/useResource';
import { usePaginatedResource } from '../hooks/usePaginatedResource';
import { useContactPickerLoader, useVehiclePickerLoader } from '../hooks/usePickerLoaders';
import { useAuth } from '../auth/AuthContext';
import {
  createExpense,
  createExpenseCategory,
  deleteExpense,
  deleteExpenseCategory,
  listExpenseCategories,
  listExpenses,
  listTreasuryAccounts,
  updateExpense,
  updateExpenseCategory,
  type Expense,
  type ExpenseCategory,
  type ExpenseInput,
} from '../api';
import { palette, radius, spacing, typography } from '../theme';

export function ExpensesScreen() {
  const { token, tenantId, hasPermission } = useAuth();
  const canManage = hasPermission('expenses.manage');
  const [showCats, setShowCats] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [catNameDraft, setCatNameDraft] = useState('');
  const [editingCat, setEditingCat] = useState<ExpenseCategory | null>(null);
  const [catBusy, setCatBusy] = useState(false);

  const {
    items: expenses,
    total: totalCount,
    loading,
    refreshing,
    loadingMore,
    loadMoreError,
    error,
    loadMore,
    retryLoadMore,
    reload,
  } = usePaginatedResource((t, tid, page) => listExpenses(t, tid, page));
  const { data: cats, reload: reloadCats } = useResource((t, tid) => listExpenseCategories(t, tid));
  const { data: treasuryRes } = useResource((t, tid) => listTreasuryAccounts(t, tid));

  const categories: ExpenseCategory[] = Array.isArray(cats)
    ? (cats as ExpenseCategory[])
    : ((cats as { data?: ExpenseCategory[] })?.data ?? []);
  const total = expenses.reduce((acc, e) => acc + Number(e.amount || 0), 0);

  const openCreate = useCallback(() => {
    setEditing(null);
    setSheetOpen(true);
  }, []);
  const openEdit = useCallback((e: Expense) => {
    setEditing(e);
    setSheetOpen(true);
  }, []);

  const submitCategory = useCallback(async () => {
    if (!token || !tenantId || !catNameDraft.trim()) return;
    setCatBusy(true);
    try {
      if (editingCat) {
        await updateExpenseCategory(token, tenantId, editingCat.id, catNameDraft.trim());
      } else {
        await createExpenseCategory(token, tenantId, catNameDraft.trim());
      }
      setCatNameDraft('');
      setEditingCat(null);
      await reloadCats();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Kategori kaydedilemedi.');
    } finally {
      setCatBusy(false);
    }
  }, [token, tenantId, catNameDraft, editingCat, reloadCats]);

  const removeCategory = useCallback(
    (c: ExpenseCategory) => {
      if (!token || !tenantId) return;
      Alert.alert('Kategoriyi sil', `"${c.name}" silinsin mi?`, [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteExpenseCategory(token, tenantId, c.id);
              await reloadCats();
            } catch (e) {
              Alert.alert('Hata', e instanceof Error ? e.message : 'Silinemedi.');
            }
          },
        },
      ]);
    },
    [token, tenantId, reloadCats],
  );

  return (
    <Screen refreshing={refreshing} onRefresh={reload} onEndReached={loadMore}>
      <Header
        title="Masraflar"
        subtitle={`${totalCount ?? expenses.length} hareket · yüklenen toplam ${formatMoney(total)} ₺`}
        right={canManage ? <HeaderActionButton label="Ekle" onPress={openCreate} /> : undefined}
      />
      <ErrorBanner message={error} />

      {loading && expenses.length === 0 ? (
        <View style={styles.loader}>
          <ActivityIndicator color={palette.brandGlow} />
        </View>
      ) : expenses.length === 0 ? (
        <Card>
          <Empty title="Masraf yok" iconName="receipt-outline" />
        </Card>
      ) : (
        <Card padded={false}>
          {expenses.map((e, idx) => (
            <View key={e.id}>
              <ExpenseRow e={e} onPress={canManage ? () => openEdit(e) : undefined} />
              {idx < expenses.length - 1 ? <View style={listDivider} /> : null}
            </View>
          ))}
        </Card>
      )}
      <LoadMoreFooter loading={loadingMore} error={loadMoreError} onRetry={retryLoadMore} />

      <Pressable onPress={() => setShowCats((x) => !x)} style={({ pressed }) => [styles.toggle, pressed && { opacity: 0.85 }]}>
        <Ionicons name={showCats ? 'chevron-up' : 'chevron-down'} size={18} color={palette.textStrong} />
        <Text style={styles.toggleText}>Kategoriler ({categories.length})</Text>
      </Pressable>

      {showCats ? (
        <Card padded={false}>
          <View style={{ padding: spacing.lg }}>
            <Section title="Masraf kategorileri" />
          </View>
          {categories.length === 0 ? (
            <View style={{ padding: spacing.lg }}>
              <Empty title="Kategori yok" iconName="pricetags-outline" />
            </View>
          ) : (
            categories.map((c, idx) => (
              <View key={c.id}>
                <ListRow
                  title={c.name}
                  leading={<View style={styles.dot} />}
                  onPress={canManage ? () => { setEditingCat(c); setCatNameDraft(c.name); } : undefined}
                  right={
                    canManage ? (
                      <Pressable onPress={() => removeCategory(c)} hitSlop={8} accessibilityLabel="Kategoriyi sil">
                        <Ionicons name="trash-outline" size={18} color="#fca5a5" />
                      </Pressable>
                    ) : undefined
                  }
                />
                {idx < categories.length - 1 ? <View style={listDivider} /> : null}
              </View>
            ))
          )}
          {canManage ? (
            <View style={styles.catAddRow}>
              <View style={{ flex: 1 }}>
                <LabeledInput
                  label={editingCat ? 'Kategori adını düzenle' : 'Yeni kategori'}
                  value={catNameDraft}
                  onChangeText={setCatNameDraft}
                  placeholder="Örn. Yakıt"
                />
              </View>
              <Pressable
                onPress={submitCategory}
                disabled={catBusy || !catNameDraft.trim()}
                style={({ pressed }) => [styles.catSaveBtn, (pressed || catBusy) && { opacity: 0.8 }]}
              >
                <Ionicons name={editingCat ? 'checkmark' : 'add'} size={18} color="#fff" />
              </Pressable>
              {editingCat ? (
                <Pressable onPress={() => { setEditingCat(null); setCatNameDraft(''); }} hitSlop={8} style={{ marginLeft: 4 }}>
                  <Ionicons name="close" size={20} color={palette.textMuted} />
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </Card>
      ) : null}

      <ExpenseFormSheet
        visible={sheetOpen}
        expense={editing}
        canFin={hasPermission('financials.view')}
        categories={categories}
        treasuryAccounts={treasuryRes?.data ?? []}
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

function ExpenseRow({ e, onPress }: { e: Expense; onPress?: () => void }) {
  const title = e.category?.name ?? 'Masraf';
  const sub = [e.vehicle?.plate, e.treasury_account?.name, e.description]
    .filter(Boolean)
    .join(' · ') || undefined;
  const date = e.occurred_at ? new Date(e.occurred_at).toLocaleDateString('tr-TR') : '';
  return (
    <ListRow
      onPress={onPress}
      leading={
        <View style={styles.iconCircle}>
          <Ionicons name="receipt-outline" size={22} color={palette.danger} />
        </View>
      }
      title={title}
      subtitle={sub}
      right={
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Text style={styles.amount}>{formatMoney(e.amount)} ₺</Text>
          <Text style={styles.date}>{date}</Text>
        </View>
      }
    />
  );
}

function ExpenseFormSheet({
  visible,
  expense,
  canFin,
  categories,
  treasuryAccounts,
  onClose,
  onSaved,
  token,
  tenantId,
}: {
  visible: boolean;
  expense: Expense | null;
  canFin: boolean;
  categories: ExpenseCategory[];
  treasuryAccounts: Array<{ id: number; name: string }>;
  onClose: () => void;
  onSaved: () => void;
  token: string | null;
  tenantId: number | null;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [treasuryAccountId, setTreasuryAccountId] = useState<number | null>(null);
  const [vehicleId, setVehicleId] = useState<number | null>(null);
  const [contactId, setContactId] = useState<number | null>(null);
  // Sunucu tarafı aramada liste bellekte olmadığı için seçilen kaydın etiketi ayrıca tutulur.
  const [vehicleTitle, setVehicleTitle] = useState<string | undefined>();
  const [contactTitle, setContactTitle] = useState<string | undefined>();
  const loadVehicles = useVehiclePickerLoader();
  const loadContacts = useContactPickerLoader();
  const [vehiclePickerOpen, setVehiclePickerOpen] = useState(false);
  const [contactPickerOpen, setContactPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setAmount(expense?.amount != null ? String(expense.amount) : '');
    setDate(expense?.occurred_at ? expense.occurred_at.slice(0, 10) : today);
    setDescription(expense?.description ?? '');
    setCategoryId(expense?.expense_category_id ?? expense?.category?.id ?? null);
    setTreasuryAccountId(expense?.treasury_account_id ?? expense?.treasury_account?.id ?? null);
    setVehicleId(expense?.vehicle_id ?? expense?.vehicle?.id ?? null);
    setContactId(expense?.contact_id ?? expense?.contact?.id ?? null);
    setVehicleTitle(expense?.vehicle?.plate);
    setContactTitle(expense?.contact?.name);
    setSaving(false);
    setDeleting(false);
  }, [visible, expense, today]);

  const submit = useCallback(async () => {
    if (!token || !tenantId) return;
    const num = parseFloat(amount.replace(',', '.'));
    if (!date || !amount || Number.isNaN(num) || num <= 0) {
      Alert.alert('Eksik bilgi', 'Tarih ve pozitif bir tutar giriniz.');
      return;
    }
    const body: ExpenseInput = {
      amount: num,
      occurred_at: date,
      description: description.trim() || null,
      expense_category_id: categoryId,
      treasury_account_id: treasuryAccountId,
      vehicle_id: vehicleId,
      contact_id: contactId,
    };
    setSaving(true);
    try {
      if (expense) {
        await updateExpense(token, tenantId, expense.id, body);
      } else {
        await createExpense(token, tenantId, body);
      }
      onSaved();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }, [token, tenantId, amount, date, description, categoryId, treasuryAccountId, vehicleId, contactId, expense, onSaved]);

  const remove = useCallback(() => {
    if (!token || !tenantId || !expense) return;
    Alert.alert('Sil', 'Bu masraf kaydı silinsin mi?', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            await deleteExpense(token, tenantId, expense.id);
            onSaved();
          } catch (e) {
            Alert.alert('Hata', e instanceof Error ? e.message : 'Silinemedi.');
          } finally {
            setDeleting(false);
          }
        },
      },
    ]);
  }, [token, tenantId, expense, onSaved]);

  return (
    <>
      <FormSheet
        visible={visible}
        title={expense ? 'Masrafı düzenle' : 'Masraf ekle'}
        onClose={onClose}
        onSave={submit}
        saving={saving}
        onDelete={expense ? remove : undefined}
        deleting={deleting}
        deleteLabel="Masrafı sil"
      >
        <LabeledInput label="Tutar (₺) *" value={amount} onChangeText={setAmount} placeholder="0" keyboardType="decimal-pad" />
        <LabeledInput label="Tarih (YYYY-AA-GG) *" value={date} onChangeText={setDate} placeholder={today} />
        <ChipSelect
          label="Kategori"
          value={categoryId}
          allowClear
          options={categories.map((c) => ({ value: c.id, label: c.name }))}
          onChange={(v) => setCategoryId(v as number | null)}
        />
        <ChipSelect
          label="Kasa/Banka"
          value={treasuryAccountId}
          allowClear
          options={treasuryAccounts.map((a) => ({ value: a.id, label: a.name }))}
          onChange={(v) => setTreasuryAccountId(v as number | null)}
        />
        <View>
          <Text style={styles.inputLabel}>Araç</Text>
          <Pressable onPress={() => setVehiclePickerOpen(true)} style={styles.pickerField}>
            <Text style={styles.pickerFieldText}>{vehicleTitle ?? 'Seçili değil'}</Text>
            {vehicleId ? (
              <Pressable onPress={() => { setVehicleId(null); setVehicleTitle(undefined); }} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={palette.textMuted} />
              </Pressable>
            ) : (
              <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
            )}
          </Pressable>
        </View>
        <View>
          <Text style={styles.inputLabel}>Cari</Text>
          <Pressable onPress={() => setContactPickerOpen(true)} style={styles.pickerField}>
            <Text style={styles.pickerFieldText}>{contactTitle ?? 'Seçili değil'}</Text>
            {contactId ? (
              <Pressable onPress={() => { setContactId(null); setContactTitle(undefined); }} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={palette.textMuted} />
              </Pressable>
            ) : (
              <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
            )}
          </Pressable>
        </View>
        <LabeledInput label="Açıklama" value={description} onChangeText={setDescription} placeholder="—" multiline />
      </FormSheet>

      <EntityPickerModal
        visible={vehiclePickerOpen}
        title="Araç seç"
        loadPage={loadVehicles}
        onSelect={(id, entity) => { setVehicleId(id); setVehicleTitle(entity.title); }}
        onClose={() => setVehiclePickerOpen(false)}
      />
      <EntityPickerModal
        visible={contactPickerOpen}
        title="Cari seç"
        loadPage={loadContacts}
        onSelect={(id, entity) => { setContactId(id); setContactTitle(entity.title); }}
        onClose={() => setContactPickerOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  loader: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  iconCircle: {
    width: 40, height: 40, borderRadius: radius.md,
    backgroundColor: 'rgba(248,113,113,0.18)',
    alignItems: 'center', justifyContent: 'center',
  },
  amount: { ...typography.bodyStrong, color: palette.danger, fontVariant: ['tabular-nums'] },
  date: { ...typography.caption, color: palette.textMuted, fontWeight: '500' },
  toggle: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingVertical: 12, paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1, borderColor: palette.surfaceBorder,
    backgroundColor: palette.surface,
    alignSelf: 'flex-start',
  },
  toggleText: { color: palette.textStrong, fontSize: 13, fontWeight: '600' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: palette.brandGlow },
  catAddRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, padding: spacing.lg, paddingTop: spacing.md },
  catSaveBtn: {
    width: 44, height: 44, borderRadius: radius.md, backgroundColor: palette.brand,
    alignItems: 'center', justifyContent: 'center',
  },
  inputLabel: {
    ...typography.caption,
    color: palette.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  pickerField: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: palette.bgSoft,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  pickerFieldText: { color: palette.textStrong, fontSize: 15, fontWeight: '500' },
});
