import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Card } from '../components/Card';
import { ErrorBanner } from '../components/ErrorBanner';
import { listDivider } from '../components/ListRow';
import { formatMoney } from '../components/MoneyText';
import { FormSheet, HeaderActionButton, LabeledInput } from '../components/FormSheet';
import { useAuth } from '../auth/AuthContext';
import {
  createPayroll,
  deleteEmployee,
  deletePayroll,
  getEmployee,
  updateEmployee,
  type Employee,
  type PayrollPayment,
} from '../api';
import type { MoreScreenProps } from '../navigation/types';
import { palette, radius, spacing, typography } from '../theme';

type Props = MoreScreenProps<'EmployeeDetail'>;

export function EmployeeDetailScreen({ route, navigation }: Props) {
  const { id } = route.params;
  const { token, tenantId, hasPermission } = useAuth();
  const canManage = hasPermission('employees.manage');

  const [data, setData] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [payrollOpen, setPayrollOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(
    async (mode: 'init' | 'refresh' = 'init') => {
      if (!token || !tenantId) return;
      mode === 'init' ? setLoading(true) : setRefreshing(true);
      setError(null);
      try {
        const res = await getEmployee(token, tenantId, id);
        setData(res);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Personel yüklenemedi.');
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
    Alert.alert('Personeli sil', `${data.name} silinsin mi?`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            await deleteEmployee(token, tenantId, id);
            navigation.goBack();
          } catch (e) {
            Alert.alert('Hata', e instanceof Error ? e.message : 'Silinemedi.');
            setDeleting(false);
          }
        },
      },
    ]);
  }, [token, tenantId, id, data, navigation]);

  const removePayroll = useCallback(
    (p: PayrollPayment) => {
      if (!token || !tenantId) return;
      Alert.alert('Ödemeyi sil', 'Bu bordro ödemesi silinsin mi?', [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: async () => {
            try {
              await deletePayroll(token, tenantId, id, p.id);
              await load('refresh');
            } catch (e) {
              Alert.alert('Hata', e instanceof Error ? e.message : 'Silinemedi.');
            }
          },
        },
      ]);
    },
    [token, tenantId, id, load],
  );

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
          <Text style={styles.muted}>Personel bulunamadı.</Text>
        </Card>
      </Screen>
    );
  }

  const payments = data.payrollPayments ?? [];
  const paidTotal = payments.reduce((a, p) => a + Number(p.amount || 0), 0);

  return (
    <Screen refreshing={refreshing} onRefresh={() => load('refresh')}>
      <ErrorBanner message={error} />

      <Card>
        <Text style={styles.name}>{data.name}</Text>
        <Text style={styles.sub}>{[data.phone, data.email].filter(Boolean).join(' · ') || 'İletişim bilgisi yok'}</Text>
        {data.salary_amount != null ? (
          <Text style={styles.balance}>{formatMoney(data.salary_amount)} ₺ / ay</Text>
        ) : null}
        {data.hire_date ? (
          <Text style={styles.sub}>İşe giriş: {new Date(data.hire_date).toLocaleDateString('tr-TR')}</Text>
        ) : null}
        {data.notes ? <Text style={[styles.sub, { marginTop: spacing.sm }]}>{data.notes}</Text> : null}
      </Card>

      {canManage ? (
        <View style={styles.toolbar}>
          <HeaderActionButton label="Düzenle" icon="create-outline" onPress={() => setEditOpen(true)} />
          <HeaderActionButton label="Ödeme ekle" icon="cash-outline" onPress={() => setPayrollOpen(true)} />
        </View>
      ) : null}

      <Card padded={false}>
        <View style={styles.cardPad}>
          <Text style={styles.sectionTitle}>Bordro ödemeleri ({payments.length}{payments.length ? ` · ${formatMoney(paidTotal)} ₺` : ''})</Text>
        </View>
        {payments.length === 0 ? (
          <View style={styles.cardPad}>
            <Text style={styles.muted}>Ödeme kaydı yok.</Text>
          </View>
        ) : (
          payments.map((p, idx) => (
            <View key={p.id}>
              <PayrollRow p={p} canManage={canManage} onDelete={() => removePayroll(p)} />
              {idx < payments.length - 1 ? <View style={listDivider} /> : null}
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
          {deleting ? <ActivityIndicator color="#fca5a5" size="small" /> : <Text style={styles.dangerBtnText}>Personeli sil</Text>}
        </Pressable>
      ) : null}

      <EditEmployeeSheet
        visible={editOpen}
        employee={data}
        onClose={() => setEditOpen(false)}
        onSaved={() => {
          setEditOpen(false);
          void load('refresh');
        }}
        token={token}
        tenantId={tenantId}
      />

      <PayrollFormSheet
        visible={payrollOpen}
        employeeId={id}
        onClose={() => setPayrollOpen(false)}
        onSaved={() => {
          setPayrollOpen(false);
          void load('refresh');
        }}
        token={token}
        tenantId={tenantId}
      />
    </Screen>
  );
}

function PayrollRow({ p, canManage, onDelete }: { p: PayrollPayment; canManage: boolean; onDelete: () => void }) {
  const date = p.paid_at ? new Date(p.paid_at).toLocaleDateString('tr-TR') : '';
  return (
    <View style={styles.payrollRow}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.payrollTitle}>{p.period_label || date || 'Ödeme'}</Text>
        <Text style={styles.sub}>{[date, p.notes].filter(Boolean).join(' · ') || '—'}</Text>
      </View>
      <Text style={styles.payrollAmount}>{p.amount != null ? `${formatMoney(p.amount)} ₺` : '—'}</Text>
      {canManage ? (
        <Pressable
          onPress={() => Alert.alert('Sil', 'Bu ödeme silinsin mi?', [
            { text: 'Vazgeç', style: 'cancel' },
            { text: 'Sil', style: 'destructive', onPress: onDelete },
          ])}
          hitSlop={8}
          style={{ marginLeft: spacing.sm }}
        >
          <Ionicons name="trash-outline" size={18} color="#fca5a5" />
        </Pressable>
      ) : null}
    </View>
  );
}

function EditEmployeeSheet({
  visible,
  employee,
  onClose,
  onSaved,
  token,
  tenantId,
}: {
  visible: boolean;
  employee: Employee;
  onClose: () => void;
  onSaved: () => void;
  token: string | null;
  tenantId: number | null;
}) {
  const [name, setName] = useState(employee.name);
  const [tcNo, setTcNo] = useState(employee.tc_no ?? '');
  const [title, setTitle] = useState(employee.title ?? '');
  const [department, setDepartment] = useState(employee.department ?? '');
  const [phone, setPhone] = useState(employee.phone ?? '');
  const [email, setEmail] = useState(employee.email ?? '');
  const [hireDate, setHireDate] = useState(employee.hire_date ? employee.hire_date.slice(0, 10) : '');
  const [salary, setSalary] = useState(employee.salary_amount != null ? String(employee.salary_amount) : '');
  const [bankName, setBankName] = useState(employee.bank_name ?? '');
  const [iban, setIban] = useState(employee.iban ?? '');
  const [notes, setNotes] = useState(employee.notes ?? '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setName(employee.name);
    setTcNo(employee.tc_no ?? '');
    setTitle(employee.title ?? '');
    setDepartment(employee.department ?? '');
    setPhone(employee.phone ?? '');
    setEmail(employee.email ?? '');
    setHireDate(employee.hire_date ? employee.hire_date.slice(0, 10) : '');
    setSalary(employee.salary_amount != null ? String(employee.salary_amount) : '');
    setBankName(employee.bank_name ?? '');
    setIban(employee.iban ?? '');
    setNotes(employee.notes ?? '');
    setSaving(false);
  }, [visible, employee]);

  const submit = useCallback(async () => {
    if (!token || !tenantId) return;
    if (!name.trim()) {
      Alert.alert('Eksik bilgi', 'Ad zorunludur.');
      return;
    }
    setSaving(true);
    try {
      await updateEmployee(token, tenantId, employee.id, {
        name: name.trim(),
        tc_no: tcNo.trim() || null,
        title: title.trim() || null,
        department: department.trim() || null,
        phone: phone.trim() || null,
        email: email.trim() || null,
        hire_date: hireDate.trim() || null,
        salary_amount: salary ? parseFloat(salary.replace(',', '.')) : null,
        bank_name: bankName.trim() || null,
        iban: iban.trim() || null,
        notes: notes.trim() || null,
      });
      onSaved();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }, [token, tenantId, employee.id, name, tcNo, title, department, phone, email, hireDate, salary, bankName, iban, notes, onSaved]);

  return (
    <FormSheet visible={visible} title="Personeli düzenle" onClose={onClose} onSave={submit} saving={saving}>
      <LabeledInput label="Ad *" value={name} onChangeText={setName} placeholder="Ad soyad" />
      <LabeledInput label="TC Kimlik No" value={tcNo} onChangeText={setTcNo} placeholder="—" keyboardType="number-pad" />
      <LabeledInput label="Ünvan" value={title} onChangeText={setTitle} placeholder="—" />
      <LabeledInput label="Departman" value={department} onChangeText={setDepartment} placeholder="—" />
      <LabeledInput label="Telefon" value={phone} onChangeText={setPhone} placeholder="—" keyboardType="phone-pad" />
      <LabeledInput label="E-posta" value={email} onChangeText={setEmail} placeholder="—" keyboardType="email-address" autoCapitalize="none" />
      <LabeledInput label="İşe giriş tarihi (YYYY-AA-GG)" value={hireDate} onChangeText={setHireDate} placeholder="—" />
      <LabeledInput label="Maaş (₺)" value={salary} onChangeText={setSalary} placeholder="0" keyboardType="decimal-pad" />
      <LabeledInput label="Banka" value={bankName} onChangeText={setBankName} placeholder="—" />
      <LabeledInput label="IBAN" value={iban} onChangeText={setIban} placeholder="—" autoCapitalize="characters" />
      <LabeledInput label="Not" value={notes} onChangeText={setNotes} placeholder="—" multiline />
    </FormSheet>
  );
}

function PayrollFormSheet({
  visible,
  employeeId,
  onClose,
  onSaved,
  token,
  tenantId,
}: {
  visible: boolean;
  employeeId: number;
  onClose: () => void;
  onSaved: () => void;
  token: string | null;
  tenantId: number | null;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [amount, setAmount] = useState('');
  const [paidAt, setPaidAt] = useState(today);
  const [periodLabel, setPeriodLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setAmount('');
    setPaidAt(today);
    setPeriodLabel('');
    setNotes('');
    setSaving(false);
  }, [visible, today]);

  const submit = useCallback(async () => {
    if (!token || !tenantId) return;
    const num = parseFloat(amount.replace(',', '.'));
    if (!paidAt || !amount || Number.isNaN(num) || num <= 0) {
      Alert.alert('Eksik bilgi', 'Tarih ve pozitif bir tutar giriniz.');
      return;
    }
    setSaving(true);
    try {
      await createPayroll(token, tenantId, employeeId, {
        amount: num,
        paid_at: paidAt,
        period_label: periodLabel.trim() || null,
        notes: notes.trim() || null,
      });
      onSaved();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Eklenemedi.');
    } finally {
      setSaving(false);
    }
  }, [token, tenantId, employeeId, amount, paidAt, periodLabel, notes, onSaved]);

  return (
    <FormSheet visible={visible} title="Bordro ödemesi ekle" onClose={onClose} onSave={submit} saving={saving}>
      <LabeledInput label="Tutar (₺) *" value={amount} onChangeText={setAmount} placeholder="0" keyboardType="decimal-pad" />
      <LabeledInput label="Ödeme tarihi (YYYY-AA-GG) *" value={paidAt} onChangeText={setPaidAt} placeholder={today} />
      <LabeledInput label="Dönem etiketi" value={periodLabel} onChangeText={setPeriodLabel} placeholder="Örn. Temmuz 2026" />
      <LabeledInput label="Not" value={notes} onChangeText={setNotes} placeholder="—" multiline />
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  loader: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  muted: { ...typography.body, color: palette.textMuted },
  name: { ...typography.title, color: palette.textStrong },
  sub: { ...typography.caption, color: palette.textMuted, marginTop: 4, fontWeight: '500' },
  balance: { ...typography.moneyLarge, color: palette.textStrong, marginTop: spacing.sm },
  toolbar: { flexDirection: 'row', gap: spacing.sm },
  cardPad: { padding: spacing.lg, paddingBottom: spacing.md },
  sectionTitle: { ...typography.overline, color: palette.textMuted },
  payrollRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  payrollTitle: { ...typography.subtitle, color: palette.textStrong },
  payrollAmount: { ...typography.bodyStrong, color: palette.textStrong, fontVariant: ['tabular-nums'] },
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
