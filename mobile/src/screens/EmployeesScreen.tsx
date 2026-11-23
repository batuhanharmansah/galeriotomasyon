import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Screen } from '../components/Screen';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { ListRow, listDivider } from '../components/ListRow';
import { Empty } from '../components/Empty';
import { ErrorBanner } from '../components/ErrorBanner';
import { formatMoney } from '../components/MoneyText';
import { FormSheet, HeaderActionButton, LabeledInput } from '../components/FormSheet';
import { LoadMoreFooter } from '../components/LoadMoreFooter';
import { usePaginatedResource } from '../hooks/usePaginatedResource';
import { useAuth } from '../auth/AuthContext';
import { createEmployee, listEmployees, type Employee, type EmployeeInput } from '../api';
import type { MoreStackParamList } from '../navigation/types';
import { palette, radius, spacing, typography } from '../theme';

type Nav = NativeStackNavigationProp<MoreStackParamList, 'Employees'>;

export function EmployeesScreen() {
  const navigation = useNavigation<Nav>();
  const { token, tenantId, hasPermission } = useAuth();
  const canManage = hasPermission('employees.manage');
  const [createOpen, setCreateOpen] = useState(false);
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
  } = usePaginatedResource((t, tid, page) => listEmployees(t, tid, page));

  return (
    <Screen refreshing={refreshing} onRefresh={reload} onEndReached={loadMore}>
      <Header
        title="Personel"
        subtitle={`${totalCount ?? items.length} kişi`}
        right={canManage ? <HeaderActionButton label="Ekle" onPress={() => setCreateOpen(true)} /> : undefined}
      />
      <ErrorBanner message={error} />

      {loading && items.length === 0 ? (
        <View style={styles.loader}>
          <ActivityIndicator color={palette.brandGlow} />
        </View>
      ) : items.length === 0 ? (
        <Card>
          <Empty title="Kayıt yok" iconName="people-circle-outline" />
        </Card>
      ) : (
        <Card padded={false}>
          {items.map((e, idx) => (
            <View key={e.id}>
              <Row e={e} onPress={() => navigation.navigate('EmployeeDetail', { id: e.id, name: e.name })} />
              {idx < items.length - 1 ? <View style={listDivider} /> : null}
            </View>
          ))}
        </Card>
      )}
      <LoadMoreFooter loading={loadingMore} error={loadMoreError} onRetry={retryLoadMore} />

      <CreateEmployeeSheet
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

function Row({ e, onPress }: { e: Employee; onPress: () => void }) {
  const sub = [e.phone, e.hire_date ? `İşe giriş: ${new Date(e.hire_date).toLocaleDateString('tr-TR')}` : undefined]
    .filter(Boolean)
    .join(' · ') || undefined;
  return (
    <ListRow
      onPress={onPress}
      leading={
        <View style={styles.iconCircle}>
          <Ionicons name="person-circle-outline" size={24} color={palette.brandGlow} />
        </View>
      }
      title={e.name}
      subtitle={sub}
      right={e.salary_amount != null ? <Text style={styles.amount}>{formatMoney(e.salary_amount)} ₺</Text> : undefined}
    />
  );
}

function CreateEmployeeSheet({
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
  const [name, setName] = useState('');
  const [tcNo, setTcNo] = useState('');
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [hireDate, setHireDate] = useState('');
  const [salary, setSalary] = useState('');
  const [bankName, setBankName] = useState('');
  const [iban, setIban] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setName('');
    setTcNo('');
    setTitle('');
    setDepartment('');
    setPhone('');
    setEmail('');
    setHireDate('');
    setSalary('');
    setBankName('');
    setIban('');
    setNotes('');
    setSaving(false);
  }, [visible]);

  const submit = useCallback(async () => {
    if (!token || !tenantId) return;
    if (!name.trim()) {
      Alert.alert('Eksik bilgi', 'Ad zorunludur.');
      return;
    }
    const body: EmployeeInput = {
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
    };
    setSaving(true);
    try {
      await createEmployee(token, tenantId, body);
      onSaved();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }, [token, tenantId, name, tcNo, title, department, phone, email, hireDate, salary, bankName, iban, notes, onSaved]);

  return (
    <FormSheet visible={visible} title="Personel ekle" onClose={onClose} onSave={submit} saving={saving}>
      <LabeledInput label="Ad *" value={name} onChangeText={setName} placeholder="Ad soyad" />
      <LabeledInput label="TC Kimlik No" value={tcNo} onChangeText={setTcNo} placeholder="—" keyboardType="number-pad" />
      <LabeledInput label="Ünvan" value={title} onChangeText={setTitle} placeholder="Örn. Satış Temsilcisi" />
      <LabeledInput label="Departman" value={department} onChangeText={setDepartment} placeholder="Örn. Satış" />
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

const styles = StyleSheet.create({
  loader: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  iconCircle: {
    width: 40, height: 40, borderRadius: radius.md,
    backgroundColor: 'rgba(99,102,241,0.18)',
    alignItems: 'center', justifyContent: 'center',
  },
  amount: { ...typography.bodyStrong, color: palette.textStrong, fontVariant: ['tabular-nums'] },
});
