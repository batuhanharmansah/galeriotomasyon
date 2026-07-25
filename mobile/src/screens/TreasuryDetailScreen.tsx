import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '../components/Screen';
import { Card } from '../components/Card';
import { ErrorBanner } from '../components/ErrorBanner';
import { listDivider } from '../components/ListRow';
import { formatMoney } from '../components/MoneyText';
import { ChipSelect, FormSheet, HeaderActionButton, LabeledInput, EnumPicker } from '../components/FormSheet';
import { useAuth } from '../auth/AuthContext';
import {
  createTreasuryMovement,
  createTreasuryTransfer,
  deleteTreasuryAccount,
  getTreasuryAccount,
  listTreasuryAccounts,
  updateTreasuryAccount,
  type TreasuryAccount,
  type TreasuryAccountDetail,
  type TreasuryMovement,
} from '../api';
import { TREASURY_TYPE_LABELS, labelOf } from '../labels';
import type { MoreScreenProps } from '../navigation/types';
import { palette, radius, spacing, typography } from '../theme';

type Props = MoreScreenProps<'TreasuryDetail'>;
const balanceOf = (a: TreasuryAccount): number => Number(a.current_balance ?? a.balance ?? 0);

export function TreasuryDetailScreen({ route, navigation }: Props) {
  const { id } = route.params;
  const { token, tenantId, hasPermission } = useAuth();
  const canManage = hasPermission('treasury.manage');

  const [data, setData] = useState<TreasuryAccountDetail | null>(null);
  const [otherAccounts, setOtherAccounts] = useState<TreasuryAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [movementOpen, setMovementOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(
    async (mode: 'init' | 'refresh' = 'init') => {
      if (!token || !tenantId) return;
      mode === 'init' ? setLoading(true) : setRefreshing(true);
      setError(null);
      try {
        const [res, all] = await Promise.all([
          getTreasuryAccount(token, tenantId, id),
          listTreasuryAccounts(token, tenantId),
        ]);
        setData(res);
        setOtherAccounts(all.data.filter((a) => a.id !== id));
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Hesap yüklenemedi.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, tenantId, id],
  );

  useEffect(() => {
    void load('init');
  }, [load]);

  const remove = useCallback(() => {
    if (!token || !tenantId || !data) return;
    Alert.alert('Hesabı sil', `${data.name} silinsin mi?`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            await deleteTreasuryAccount(token, tenantId, id);
            navigation.goBack();
          } catch (e) {
            Alert.alert('Hata', e instanceof Error ? e.message : 'Silinemedi.');
            setDeleting(false);
          }
        },
      },
    ]);
  }, [token, tenantId, id, data, navigation]);

  if (loading && !data) {
    return (
      <Screen>
        <View style={styles.loader}>
          <ActivityIndicator color={palette.brandGlow} />
        </View>
      </Screen>
    );
  }

  if (!data) {
    return (
      <Screen refreshing={refreshing} onRefresh={() => load('refresh')}>
        <ErrorBanner message={error} />
        <Card>
          <Text style={styles.muted}>Hesap bulunamadı.</Text>
        </Card>
      </Screen>
    );
  }

  const bal = balanceOf(data);
  const movements = data.movements ?? [];

  return (
    <Screen refreshing={refreshing} onRefresh={() => load('refresh')}>
      <ErrorBanner message={error} />

      <Card>
        <Text style={styles.fieldLabel}>{labelOf(TREASURY_TYPE_LABELS, data.type)}</Text>
        <Text style={styles.name}>{data.name}</Text>
        <Text style={[styles.balance, { color: bal < 0 ? palette.danger : palette.textStrong }]}>
          {formatMoney(bal)} ₺
        </Text>
        {(data.bank_name || data.iban) ? (
          <Text style={styles.sub}>{[data.bank_name, data.iban].filter(Boolean).join(' · ')}</Text>
        ) : null}
      </Card>

      {canManage ? (
        <View style={styles.toolbar}>
          <HeaderActionButton label="Düzenle" icon="create-outline" onPress={() => setEditOpen(true)} />
          <HeaderActionButton label="Hareket ekle" icon="swap-vertical-outline" onPress={() => setMovementOpen(true)} />
          <HeaderActionButton label="Transfer" icon="repeat-outline" onPress={() => setTransferOpen(true)} />
        </View>
      ) : null}

      <Card padded={false}>
        <View style={styles.cardPad}>
          <Text style={styles.sectionTitle}>Hareketler ({movements.length})</Text>
        </View>
        {movements.length === 0 ? (
          <View style={styles.cardPad}>
            <Text style={styles.muted}>Hareket kaydı yok.</Text>
          </View>
        ) : (
          movements.map((m, idx) => (
            <View key={m.id}>
              <MovementRow m={m} />
              {idx < movements.length - 1 ? <View style={listDivider} /> : null}
            </View>
          ))
        )}
      </Card>

      {canManage ? (
        <Pressable
          onPress={remove}
          disabled={deleting}
          style={({ pressed }) => [styles.dangerBtn, (pressed || deleting) && { opacity: 0.7 }]}
        >
          {deleting ? <ActivityIndicator color="#fca5a5" size="small" /> : <Text style={styles.dangerBtnText}>Hesabı sil</Text>}
        </Pressable>
      ) : null}

      <EditAccountSheet
        visible={editOpen}
        account={data}
        onClose={() => setEditOpen(false)}
        onSaved={() => {
          setEditOpen(false);
          void load('refresh');
        }}
        token={token}
        tenantId={tenantId}
      />

      <MovementFormSheet
        visible={movementOpen}
        accountId={id}
        onClose={() => setMovementOpen(false)}
        onSaved={() => {
          setMovementOpen(false);
          void load('refresh');
        }}
        token={token}
        tenantId={tenantId}
      />

      <TransferFormSheet
        visible={transferOpen}
        fromAccountId={id}
        otherAccounts={otherAccounts}
        onClose={() => setTransferOpen(false)}
        onSaved={() => {
          setTransferOpen(false);
          void load('refresh');
        }}
        token={token}
        tenantId={tenantId}
      />
    </Screen>
  );
}

function MovementRow({ m }: { m: TreasuryMovement }) {
  const isIn = m.direction === 'in';
  const date = m.occurred_at ? new Date(m.occurred_at).toLocaleDateString('tr-TR') : '';
  return (
    <View style={styles.movementRow}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.movementTitle} numberOfLines={2}>{m.description || (isIn ? 'Giriş' : 'Çıkış')}</Text>
        <Text style={styles.sub}>{date}</Text>
      </View>
      <Text style={[styles.movementAmount, { color: isIn ? palette.success : palette.danger }]}>
        {isIn ? '+' : '-'}{formatMoney(m.amount)} ₺
      </Text>
    </View>
  );
}

function EditAccountSheet({
  visible,
  account,
  onClose,
  onSaved,
  token,
  tenantId,
}: {
  visible: boolean;
  account: TreasuryAccount;
  onClose: () => void;
  onSaved: () => void;
  token: string | null;
  tenantId: number | null;
}) {
  const [name, setName] = useState(account.name);
  const [bankName, setBankName] = useState(account.bank_name ?? '');
  const [iban, setIban] = useState(account.iban ?? '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setName(account.name);
    setBankName(account.bank_name ?? '');
    setIban(account.iban ?? '');
    setSaving(false);
  }, [visible, account]);

  const submit = useCallback(async () => {
    if (!token || !tenantId) return;
    if (!name.trim()) {
      Alert.alert('Eksik bilgi', 'Hesap adı zorunludur.');
      return;
    }
    setSaving(true);
    try {
      await updateTreasuryAccount(token, tenantId, account.id, {
        name: name.trim(),
        bank_name: bankName.trim() || null,
        iban: iban.trim() || null,
      });
      onSaved();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }, [token, tenantId, account.id, name, bankName, iban, onSaved]);

  return (
    <FormSheet visible={visible} title="Hesabı düzenle" onClose={onClose} onSave={submit} saving={saving}>
      <LabeledInput label="Hesap adı *" value={name} onChangeText={setName} placeholder="Örn. Merkez Kasa" />
      {account.type === 'bank' ? (
        <>
          <LabeledInput label="Banka" value={bankName} onChangeText={setBankName} placeholder="—" />
          <LabeledInput label="IBAN" value={iban} onChangeText={setIban} placeholder="—" autoCapitalize="characters" />
        </>
      ) : null}
    </FormSheet>
  );
}

function MovementFormSheet({
  visible,
  accountId,
  onClose,
  onSaved,
  token,
  tenantId,
}: {
  visible: boolean;
  accountId: number;
  onClose: () => void;
  onSaved: () => void;
  token: string | null;
  tenantId: number | null;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [direction, setDirection] = useState<'in' | 'out'>('in');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDirection('in');
    setAmount('');
    setDate(today);
    setDescription('');
    setSaving(false);
  }, [visible, today]);

  const submit = useCallback(async () => {
    if (!token || !tenantId) return;
    const num = parseFloat(amount.replace(',', '.'));
    if (!date || !amount || Number.isNaN(num) || num <= 0) {
      Alert.alert('Eksik bilgi', 'Tarih ve pozitif bir tutar giriniz.');
      return;
    }
    setSaving(true);
    try {
      await createTreasuryMovement(token, tenantId, accountId, {
        direction,
        amount: num,
        occurred_at: date,
        description: description.trim() || null,
      });
      onSaved();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Eklenemedi.');
    } finally {
      setSaving(false);
    }
  }, [token, tenantId, accountId, direction, amount, date, description, onSaved]);

  return (
    <FormSheet visible={visible} title="Hareket ekle" onClose={onClose} onSave={submit} saving={saving}>
      <EnumPicker label="Yön" value={direction} options={{ in: 'Giriş', out: 'Çıkış' }} onChange={(v) => setDirection(v as 'in' | 'out')} />
      <LabeledInput label="Tutar (₺) *" value={amount} onChangeText={setAmount} placeholder="0" keyboardType="decimal-pad" />
      <LabeledInput label="Tarih (YYYY-AA-GG) *" value={date} onChangeText={setDate} placeholder={today} />
      <LabeledInput label="Açıklama" value={description} onChangeText={setDescription} placeholder="—" multiline />
    </FormSheet>
  );
}

function TransferFormSheet({
  visible,
  fromAccountId,
  otherAccounts,
  onClose,
  onSaved,
  token,
  tenantId,
}: {
  visible: boolean;
  fromAccountId: number;
  otherAccounts: TreasuryAccount[];
  onClose: () => void;
  onSaved: () => void;
  token: string | null;
  tenantId: number | null;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [toAccountId, setToAccountId] = useState<number | null>(null);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setToAccountId(otherAccounts[0]?.id ?? null);
    setAmount('');
    setDate(today);
    setNote('');
    setSaving(false);
  }, [visible, otherAccounts, today]);

  const submit = useCallback(async () => {
    if (!token || !tenantId) return;
    const num = parseFloat(amount.replace(',', '.'));
    if (!toAccountId || !date || !amount || Number.isNaN(num) || num <= 0) {
      Alert.alert('Eksik bilgi', 'Hedef hesap, tarih ve pozitif bir tutar giriniz.');
      return;
    }
    setSaving(true);
    try {
      await createTreasuryTransfer(token, tenantId, {
        from_account_id: fromAccountId,
        to_account_id: toAccountId,
        amount: num,
        occurred_at: date,
        note: note.trim() || null,
      });
      onSaved();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Transfer yapılamadı.');
    } finally {
      setSaving(false);
    }
  }, [token, tenantId, fromAccountId, toAccountId, amount, date, note, onSaved]);

  return (
    <FormSheet visible={visible} title="Hesaba transfer" onClose={onClose} onSave={submit} saving={saving}>
      {otherAccounts.length === 0 ? (
        <Text style={styles.muted}>Transfer için başka hesap yok.</Text>
      ) : (
        <ChipSelect
          label="Hedef hesap"
          value={toAccountId}
          options={otherAccounts.map((a) => ({ value: a.id, label: a.name }))}
          onChange={(v) => setToAccountId(v as number | null)}
        />
      )}
      <LabeledInput label="Tutar (₺) *" value={amount} onChangeText={setAmount} placeholder="0" keyboardType="decimal-pad" />
      <LabeledInput label="Tarih (YYYY-AA-GG) *" value={date} onChangeText={setDate} placeholder={today} />
      <LabeledInput label="Not" value={note} onChangeText={setNote} placeholder="—" multiline />
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  loader: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  muted: { ...typography.body, color: palette.textMuted },
  fieldLabel: { ...typography.caption, color: palette.textMuted, textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: '600' },
  name: { ...typography.title, color: palette.textStrong, marginTop: 2 },
  balance: { ...typography.moneyLarge, marginTop: spacing.sm },
  sub: { ...typography.caption, color: palette.textMuted, marginTop: 4, fontWeight: '500' },
  toolbar: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  cardPad: { padding: spacing.lg, paddingBottom: spacing.md },
  sectionTitle: { ...typography.overline, color: palette.textMuted },
  movementRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  movementTitle: { ...typography.subtitle, color: palette.textStrong },
  movementAmount: { ...typography.bodyStrong, fontVariant: ['tabular-nums'] },
  dangerBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: 'rgba(248,113,113,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(248,113,113,0.35)',
  },
  dangerBtnText: { ...typography.body, color: '#fca5a5', fontWeight: '700' },
});
