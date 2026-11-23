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
import { createLoan, listLoans, type Loan, type LoanInput } from '../api';
import type { MoreStackParamList } from '../navigation/types';
import { palette, radius, spacing, typography } from '../theme';

type Nav = NativeStackNavigationProp<MoreStackParamList, 'Loans'>;

export function LoansScreen() {
  const navigation = useNavigation<Nav>();
  const { token, tenantId, hasPermission } = useAuth();
  const canManage = hasPermission('loans.manage');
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
  } = usePaginatedResource((t, tid, page) => listLoans(t, tid, page));
  const total = items.reduce((a, l) => a + Number(l.principal || 0), 0);

  return (
    <Screen refreshing={refreshing} onRefresh={reload} onEndReached={loadMore}>
      <Header
        title="Krediler"
        subtitle={`${totalCount ?? items.length} kredi · yüklenen anapara ${formatMoney(total)} ₺`}
        right={canManage ? <HeaderActionButton label="Kredi ekle" onPress={() => setCreateOpen(true)} /> : undefined}
      />
      <ErrorBanner message={error} />

      {loading && items.length === 0 ? (
        <View style={styles.loader}>
          <ActivityIndicator color={palette.brandGlow} />
        </View>
      ) : items.length === 0 ? (
        <Card>
          <Empty title="Kredi yok" iconName="trending-up-outline" />
        </Card>
      ) : (
        <Card padded={false}>
          {items.map((l, idx) => (
            <View key={l.id}>
              <LoanRow l={l} onPress={() => navigation.navigate('LoanDetail', { id: l.id, lenderName: l.lender_name })} />
              {idx < items.length - 1 ? <View style={listDivider} /> : null}
            </View>
          ))}
        </Card>
      )}
      <LoadMoreFooter loading={loadingMore} error={loadMoreError} onRetry={retryLoadMore} />

      <CreateLoanSheet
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

function LoanRow({ l, onPress }: { l: Loan; onPress: () => void }) {
  const sub = [
    l.interest_rate ? `%${l.interest_rate}` : undefined,
    l.term_count ? `${l.term_count} taksit` : undefined,
    l.start_date ? `Başl. ${new Date(l.start_date).toLocaleDateString('tr-TR')}` : undefined,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <ListRow
      onPress={onPress}
      leading={
        <View style={styles.iconCircle}>
          <Ionicons name="business-outline" size={20} color={palette.brandGlow} />
        </View>
      }
      title={l.lender_name || 'Kredi'}
      subtitle={sub || undefined}
      right={l.principal != null ? <Text style={styles.amount}>{formatMoney(l.principal)} ₺</Text> : undefined}
    />
  );
}

function CreateLoanSheet({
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
  const today = new Date().toISOString().slice(0, 10);
  const [lenderName, setLenderName] = useState('');
  const [principal, setPrincipal] = useState('');
  const [interestRate, setInterestRate] = useState('');
  const [startDate, setStartDate] = useState(today);
  const [termCount, setTermCount] = useState('12');
  const [installmentAmount, setInstallmentAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setLenderName('');
    setPrincipal('');
    setInterestRate('');
    setStartDate(today);
    setTermCount('12');
    setInstallmentAmount('');
    setNotes('');
    setSaving(false);
  }, [visible, today]);

  const submit = useCallback(async () => {
    if (!token || !tenantId) return;
    const p = parseFloat(principal.replace(',', '.'));
    const term = parseInt(termCount, 10);
    const inst = parseFloat(installmentAmount.replace(',', '.'));
    if (!lenderName.trim() || !startDate || Number.isNaN(p) || p <= 0 || !term || term < 1 || Number.isNaN(inst) || inst <= 0) {
      Alert.alert('Eksik bilgi', 'Kredi veren, anapara, başlangıç tarihi, taksit sayısı ve taksit tutarı zorunludur.');
      return;
    }
    const body: LoanInput = {
      lender_name: lenderName.trim(),
      principal: p,
      interest_rate: interestRate ? parseFloat(interestRate.replace(',', '.')) : null,
      start_date: startDate,
      term_count: term,
      installment_amount: inst,
      notes: notes.trim() || null,
    };
    setSaving(true);
    try {
      await createLoan(token, tenantId, body);
      onSaved();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }, [token, tenantId, lenderName, principal, interestRate, startDate, termCount, installmentAmount, notes, onSaved]);

  return (
    <FormSheet visible={visible} title="Kredi ekle" onClose={onClose} onSave={submit} saving={saving}>
      <LabeledInput label="Kredi veren *" value={lenderName} onChangeText={setLenderName} placeholder="Banka adı" />
      <LabeledInput label="Anapara (₺) *" value={principal} onChangeText={setPrincipal} placeholder="0" keyboardType="decimal-pad" />
      <LabeledInput label="Faiz oranı (%)" value={interestRate} onChangeText={setInterestRate} placeholder="0" keyboardType="decimal-pad" />
      <LabeledInput label="Başlangıç tarihi (YYYY-AA-GG) *" value={startDate} onChangeText={setStartDate} placeholder={today} />
      <LabeledInput label="Taksit sayısı *" value={termCount} onChangeText={setTermCount} placeholder="12" keyboardType="number-pad" />
      <LabeledInput label="Taksit tutarı (₺) *" value={installmentAmount} onChangeText={setInstallmentAmount} placeholder="0" keyboardType="decimal-pad" />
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
