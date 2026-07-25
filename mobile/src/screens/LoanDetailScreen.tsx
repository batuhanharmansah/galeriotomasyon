import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '../components/Screen';
import { Card } from '../components/Card';
import { Badge } from '../components/Badge';
import { ErrorBanner } from '../components/ErrorBanner';
import { listDivider } from '../components/ListRow';
import { formatMoney } from '../components/MoneyText';
import { FormSheet, HeaderActionButton, LabeledInput } from '../components/FormSheet';
import { useAuth } from '../auth/AuthContext';
import { deleteLoan, getLoan, payLoanInstallment, updateLoan, type Loan, type LoanInstallment } from '../api';
import type { MoreScreenProps } from '../navigation/types';
import { palette, radius, spacing, typography } from '../theme';

type Props = MoreScreenProps<'LoanDetail'>;

export function LoanDetailScreen({ route, navigation }: Props) {
  const { id } = route.params;
  const { token, tenantId, hasPermission } = useAuth();
  const canManage = hasPermission('loans.manage');

  const [data, setData] = useState<Loan | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [payingInstallment, setPayingInstallment] = useState<LoanInstallment | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(
    async (mode: 'init' | 'refresh' = 'init') => {
      if (!token || !tenantId) return;
      mode === 'init' ? setLoading(true) : setRefreshing(true);
      setError(null);
      try {
        const res = await getLoan(token, tenantId, id);
        setData(res);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Kredi yüklenemedi.');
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
    Alert.alert('Krediyi sil', `${data.lender_name} silinsin mi?`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            await deleteLoan(token, tenantId, id);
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
          <Text style={styles.muted}>Kredi bulunamadı.</Text>
        </Card>
      </Screen>
    );
  }

  const installments = data.installments ?? [];
  const paidSum = installments.reduce((a, i) => a + Number(i.paid_amount || 0), 0);

  return (
    <Screen refreshing={refreshing} onRefresh={() => load('refresh')}>
      <ErrorBanner message={error} />

      <Card>
        <Text style={styles.fieldLabel}>Kredi veren</Text>
        <Text style={styles.name}>{data.lender_name}</Text>
        {data.principal != null ? (
          <Text style={styles.balance}>{formatMoney(data.principal)} ₺</Text>
        ) : null}
        <View style={styles.fieldGrid}>
          {data.interest_rate != null ? <Field label="Faiz oranı" value={`%${data.interest_rate}`} /> : null}
          {data.start_date ? <Field label="Başlangıç" value={new Date(data.start_date).toLocaleDateString('tr-TR')} /> : null}
          {data.term_count != null ? <Field label="Taksit sayısı" value={String(data.term_count)} /> : null}
          {data.installment_amount != null ? <Field label="Taksit tutarı" value={`${formatMoney(data.installment_amount)} ₺`} /> : null}
        </View>
        {data.principal != null ? <Field label="Ödenen toplam" value={`${formatMoney(paidSum)} ₺`} /> : null}
        {data.notes ? <Text style={[styles.sub, { marginTop: spacing.sm }]}>{data.notes}</Text> : null}
      </Card>

      {canManage ? (
        <View style={styles.toolbar}>
          <HeaderActionButton label="Düzenle" icon="create-outline" onPress={() => setEditOpen(true)} />
        </View>
      ) : null}

      <Card padded={false}>
        <View style={styles.cardPad}>
          <Text style={styles.sectionTitle}>Taksitler ({installments.length})</Text>
        </View>
        {installments.length === 0 ? (
          <View style={styles.cardPad}>
            <Text style={styles.muted}>Taksit kaydı yok.</Text>
          </View>
        ) : (
          installments.map((ins, idx) => (
            <View key={ins.id}>
              <InstallmentRow ins={ins} canManage={canManage} onPay={() => setPayingInstallment(ins)} />
              {idx < installments.length - 1 ? <View style={listDivider} /> : null}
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
          {deleting ? <ActivityIndicator color="#fca5a5" size="small" /> : <Text style={styles.dangerBtnText}>Krediyi sil</Text>}
        </Pressable>
      ) : null}

      <EditLoanSheet
        visible={editOpen}
        loan={data}
        onClose={() => setEditOpen(false)}
        onSaved={() => {
          setEditOpen(false);
          void load('refresh');
        }}
        token={token}
        tenantId={tenantId}
      />

      <PayInstallmentSheet
        installment={payingInstallment}
        onClose={() => setPayingInstallment(null)}
        onSaved={() => {
          setPayingInstallment(null);
          void load('refresh');
        }}
        token={token}
        tenantId={tenantId}
      />
    </Screen>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ width: '50%', paddingRight: spacing.sm, marginTop: spacing.sm }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={styles.fieldValue}>{value}</Text>
    </View>
  );
}

function InstallmentRow({ ins, canManage, onPay }: { ins: LoanInstallment; canManage: boolean; onPay: () => void }) {
  const amount = Number(ins.amount ?? 0);
  const paid = Number(ins.paid_amount ?? 0);
  const isPaid = ins.paid_at != null && paid >= amount;
  const badge = isPaid
    ? { bg: 'rgba(34,211,165,0.18)', fg: '#34d399', label: 'Ödendi' }
    : paid > 0
      ? { bg: 'rgba(245,158,11,0.2)', fg: '#fbbf24', label: 'Kısmi' }
      : { bg: 'rgba(148,163,184,0.2)', fg: '#cbd5e1', label: 'Bekliyor' };
  return (
    <View style={styles.instRow}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.instTitle}>Taksit #{ins.sequence}</Text>
        <Text style={styles.sub}>
          Vade: {ins.due_date ? new Date(ins.due_date).toLocaleDateString('tr-TR') : '—'}
          {ins.amount != null ? ` · ${formatMoney(ins.amount)} ₺` : ''}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 6 }}>
        <Badge label={badge.label} bg={badge.bg} fg={badge.fg} />
        {canManage && !isPaid ? (
          <Pressable onPress={onPay} style={({ pressed }) => [styles.payBtn, pressed && { opacity: 0.8 }]}>
            <Text style={styles.payBtnText}>Öde</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function EditLoanSheet({
  visible,
  loan,
  onClose,
  onSaved,
  token,
  tenantId,
}: {
  visible: boolean;
  loan: Loan;
  onClose: () => void;
  onSaved: () => void;
  token: string | null;
  tenantId: number | null;
}) {
  const [lenderName, setLenderName] = useState(loan.lender_name);
  const [interestRate, setInterestRate] = useState(loan.interest_rate != null ? String(loan.interest_rate) : '');
  const [notes, setNotes] = useState(loan.notes ?? '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setLenderName(loan.lender_name);
    setInterestRate(loan.interest_rate != null ? String(loan.interest_rate) : '');
    setNotes(loan.notes ?? '');
    setSaving(false);
  }, [visible, loan]);

  const submit = useCallback(async () => {
    if (!token || !tenantId) return;
    if (!lenderName.trim()) {
      Alert.alert('Eksik bilgi', 'Kredi veren zorunludur.');
      return;
    }
    setSaving(true);
    try {
      await updateLoan(token, tenantId, loan.id, {
        lender_name: lenderName.trim(),
        interest_rate: interestRate ? parseFloat(interestRate.replace(',', '.')) : null,
        notes: notes.trim() || null,
      });
      onSaved();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }, [token, tenantId, loan.id, lenderName, interestRate, notes, onSaved]);

  return (
    <FormSheet visible={visible} title="Krediyi düzenle" onClose={onClose} onSave={submit} saving={saving}>
      <LabeledInput label="Kredi veren *" value={lenderName} onChangeText={setLenderName} placeholder="Banka adı" />
      <LabeledInput label="Faiz oranı (%)" value={interestRate} onChangeText={setInterestRate} placeholder="0" keyboardType="decimal-pad" />
      <LabeledInput label="Not" value={notes} onChangeText={setNotes} placeholder="—" multiline />
      <Text style={styles.hint}>Anapara ve taksit tutarı, taksitler oluşturulduğu için burada değiştirilemez.</Text>
    </FormSheet>
  );
}

function PayInstallmentSheet({
  installment,
  onClose,
  onSaved,
  token,
  tenantId,
}: {
  installment: LoanInstallment | null;
  onClose: () => void;
  onSaved: () => void;
  token: string | null;
  tenantId: number | null;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [amount, setAmount] = useState('');
  const [paidAt, setPaidAt] = useState(today);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!installment) return;
    const remaining = Number(installment.amount ?? 0) - Number(installment.paid_amount ?? 0);
    setAmount(remaining > 0 ? String(remaining) : '');
    setPaidAt(today);
    setSaving(false);
  }, [installment, today]);

  const submit = useCallback(async () => {
    if (!token || !tenantId || !installment) return;
    const num = parseFloat(amount.replace(',', '.'));
    if (!paidAt || !amount || Number.isNaN(num) || num <= 0) {
      Alert.alert('Eksik bilgi', 'Tarih ve pozitif bir tutar giriniz.');
      return;
    }
    setSaving(true);
    try {
      await payLoanInstallment(token, tenantId, installment.id, { amount: num, paid_at: paidAt });
      onSaved();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Ödeme kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }, [token, tenantId, installment, amount, paidAt, onSaved]);

  return (
    <FormSheet visible={!!installment} title={`Taksit #${installment?.sequence ?? ''} öde`} onClose={onClose} onSave={submit} saving={saving}>
      <LabeledInput label="Ödenen tutar (₺) *" value={amount} onChangeText={setAmount} placeholder="0" keyboardType="decimal-pad" />
      <LabeledInput label="Ödeme tarihi (YYYY-AA-GG) *" value={paidAt} onChangeText={setPaidAt} placeholder={today} />
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  loader: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  muted: { ...typography.body, color: palette.textMuted },
  fieldLabel: { ...typography.caption, color: palette.textMuted, textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: '600' },
  fieldValue: { ...typography.bodyStrong, color: palette.textStrong, marginTop: 2 },
  fieldGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  name: { ...typography.title, color: palette.textStrong, marginTop: 2 },
  balance: { ...typography.moneyLarge, color: palette.textStrong, marginTop: spacing.sm },
  sub: { ...typography.caption, color: palette.textMuted, marginTop: 4, fontWeight: '500' },
  toolbar: { flexDirection: 'row', gap: spacing.sm },
  cardPad: { padding: spacing.lg, paddingBottom: spacing.md },
  sectionTitle: { ...typography.overline, color: palette.textMuted },
  instRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  instTitle: { ...typography.subtitle, color: palette.textStrong },
  payBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(34,211,165,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(52,211,153,0.4)',
  },
  payBtnText: { color: '#34d399', fontSize: 12, fontWeight: '700' },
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
  hint: { ...typography.caption, color: palette.textMuted, fontStyle: 'italic' },
});
