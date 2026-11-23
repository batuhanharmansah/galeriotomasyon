import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { ListRow, listDivider } from '../components/ListRow';
import { Empty } from '../components/Empty';
import { ErrorBanner } from '../components/ErrorBanner';
import { formatMoney } from '../components/MoneyText';
import { ChipSelect, FormSheet, HeaderActionButton, LabeledInput } from '../components/FormSheet';
import { EntityPickerModal } from '../components/EntityPickerModal';
import { LoadMoreFooter } from '../components/LoadMoreFooter';
import { useResource } from '../hooks/useResource';
import { usePaginatedResource } from '../hooks/usePaginatedResource';
import { useContactPickerLoader, useVehiclePickerLoader } from '../hooks/usePickerLoaders';
import { useAuth } from '../auth/AuthContext';
import {
  createVehicleSale,
  deleteVehicleSale,
  listTreasuryAccounts,
  listVehicleSales,
  type VehicleSale,
  type VehicleSaleInput,
} from '../api';
import { PAYMENT_METHOD_LABELS } from '../labels';
import { palette, radius, spacing, typography } from '../theme';

export function VehicleSalesScreen() {
  const { token, tenantId, hasPermission } = useAuth();
  const canManage = hasPermission('vehicle_sales.manage') && hasPermission('financials.view');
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
  } = usePaginatedResource((t, tid, page) => listVehicleSales(t, tid, page));
  const { data: treasuryRes } = useResource((t, tid) => listTreasuryAccounts(t, tid));

  const total = items.reduce((acc, s) => acc + Number(s.sale_price || 0), 0);

  const cancelSale = useCallback(
    (sale: VehicleSale) => {
      if (!token || !tenantId) return;
      Alert.alert(
        'Satışı iptal et',
        `${sale.vehicle?.plate ?? 'Araç'} satışı iptal edilsin mi? Araç yeniden stoğa alınır.`,
        [
          { text: 'Vazgeç', style: 'cancel' },
          {
            text: 'İptal et',
            style: 'destructive',
            onPress: async () => {
              try {
                await deleteVehicleSale(token, tenantId, sale.id);
                void reload();
              } catch (e) {
                Alert.alert('Hata', e instanceof Error ? e.message : 'İptal edilemedi.');
              }
            },
          },
        ],
      );
    },
    [token, tenantId, reload],
  );

  return (
    <Screen refreshing={refreshing} onRefresh={reload} onEndReached={loadMore}>
      <Header
        title="Araç satışları"
        subtitle={`${totalCount ?? items.length} satış · yüklenen toplam ${formatMoney(total)} ₺`}
        right={canManage ? <HeaderActionButton label="Yeni satış" onPress={() => setCreateOpen(true)} /> : undefined}
      />
      <ErrorBanner message={error} />

      {loading && items.length === 0 ? (
        <View style={styles.loader}>
          <ActivityIndicator color={palette.brandGlow} />
        </View>
      ) : items.length === 0 ? (
        <Card>
          <Empty title="Henüz satış yok" iconName="pricetag-outline" />
        </Card>
      ) : (
        <Card padded={false}>
          {items.map((s, idx) => (
            <View key={s.id}>
              <SaleRow sale={s} onLongPress={canManage ? () => cancelSale(s) : undefined} />
              {idx < items.length - 1 ? <View style={listDivider} /> : null}
            </View>
          ))}
        </Card>
      )}
      <LoadMoreFooter loading={loadingMore} error={loadMoreError} onRetry={retryLoadMore} />
      {canManage && items.length > 0 ? <Text style={styles.hint}>Bir satışı iptal etmek için basılı tutun.</Text> : null}

      <CreateSaleSheet
        visible={createOpen}
        treasuryAccounts={treasuryRes?.data ?? []}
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

function SaleRow({ sale, onLongPress }: { sale: VehicleSale; onLongPress?: () => void }) {
  const title = sale.vehicle?.plate || `Araç #${sale.vehicle_id}`;
  const sub = [sale.contact?.name, sale.payment_method ? labelOfPayment(sale.payment_method) : undefined, sale.sale_invoice_no]
    .filter(Boolean)
    .join(' · ') || '—';
  const date = sale.sold_at ? new Date(sale.sold_at).toLocaleDateString('tr-TR') : '';
  return (
    <Pressable onLongPress={onLongPress} delayLongPress={400}>
      <ListRow
        leading={
          <View style={styles.iconCircle}>
            <Ionicons name="cash-outline" size={22} color={palette.success} />
          </View>
        }
        title={title}
        subtitle={sub}
        right={
          <View style={{ alignItems: 'flex-end', gap: 2 }}>
            <Text style={styles.price}>{formatMoney(sale.sale_price)} ₺</Text>
            <Text style={styles.date}>{date}</Text>
          </View>
        }
      />
    </Pressable>
  );
}

function labelOfPayment(v: string): string {
  return PAYMENT_METHOD_LABELS[v] ?? v;
}

function CreateSaleSheet({
  visible,
  treasuryAccounts,
  onClose,
  onSaved,
  token,
  tenantId,
}: {
  visible: boolean;
  treasuryAccounts: Array<{ id: number; name: string }>;
  onClose: () => void;
  onSaved: () => void;
  token: string | null;
  tenantId: number | null;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [vehicleId, setVehicleId] = useState<number | null>(null);
  const [contactId, setContactId] = useState<number | null>(null);
  const [vehicleTitle, setVehicleTitle] = useState<string | undefined>();
  const [contactTitle, setContactTitle] = useState<string | undefined>();
  const loadVehicles = useVehiclePickerLoader({ status: 'in_stock' });
  const loadContacts = useContactPickerLoader();
  const [treasuryAccountId, setTreasuryAccountId] = useState<number | null>(null);
  const [salePrice, setSalePrice] = useState('');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [soldAt, setSoldAt] = useState(today);
  const [paymentMethod, setPaymentMethod] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [vehiclePickerOpen, setVehiclePickerOpen] = useState(false);
  const [contactPickerOpen, setContactPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setVehicleId(null);
    setContactId(null);
    setVehicleTitle(undefined);
    setContactTitle(undefined);
    setTreasuryAccountId(null);
    setSalePrice('');
    setInvoiceNo('');
    setSoldAt(today);
    setPaymentMethod(null);
    setNotes('');
    setSaving(false);
  }, [visible, today]);

  const submit = useCallback(async () => {
    if (!token || !tenantId) return;
    const num = parseFloat(salePrice.replace(',', '.'));
    if (!vehicleId || !soldAt || Number.isNaN(num) || num <= 0) {
      Alert.alert('Eksik bilgi', 'Araç, tarih ve pozitif bir satış fiyatı giriniz.');
      return;
    }
    const body: VehicleSaleInput = {
      vehicle_id: vehicleId,
      contact_id: contactId,
      treasury_account_id: treasuryAccountId,
      sale_price: num,
      sale_invoice_no: invoiceNo.trim() || null,
      sold_at: soldAt,
      payment_method: paymentMethod,
      notes: notes.trim() || null,
    };
    setSaving(true);
    try {
      await createVehicleSale(token, tenantId, body);
      onSaved();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Satış kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }, [token, tenantId, vehicleId, contactId, treasuryAccountId, salePrice, invoiceNo, soldAt, paymentMethod, notes, onSaved]);

  return (
    <>
      <FormSheet visible={visible} title="Yeni satış" onClose={onClose} onSave={submit} saving={saving}>
        <View>
          <Text style={styles.inputLabel}>Araç *</Text>
          <Pressable onPress={() => setVehiclePickerOpen(true)} style={styles.pickerField}>
            <Text style={styles.pickerFieldText}>{vehicleTitle ?? 'Stoktaki bir araç seçin'}</Text>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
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
        <ChipSelect
          label="Kasa/Banka"
          value={treasuryAccountId}
          allowClear
          options={treasuryAccounts.map((a) => ({ value: a.id, label: a.name }))}
          onChange={(v) => setTreasuryAccountId(v as number | null)}
        />
        <ChipSelect
          label="Ödeme yöntemi"
          value={paymentMethod}
          allowClear
          options={Object.entries(PAYMENT_METHOD_LABELS).map(([v, l]) => ({ value: v, label: l }))}
          onChange={(v) => setPaymentMethod(v as string | null)}
        />
        <LabeledInput label="Satış fiyatı (₺) *" value={salePrice} onChangeText={setSalePrice} placeholder="0" keyboardType="decimal-pad" />
        <LabeledInput label="Fatura no" value={invoiceNo} onChangeText={setInvoiceNo} placeholder="—" />
        <LabeledInput label="Satış tarihi (YYYY-AA-GG) *" value={soldAt} onChangeText={setSoldAt} placeholder={today} />
        <LabeledInput label="Not" value={notes} onChangeText={setNotes} placeholder="—" multiline />
      </FormSheet>

      <EntityPickerModal
        visible={vehiclePickerOpen}
        title="Stoktaki araç seç"
        loadPage={loadVehicles}
        onSelect={(id, entity) => { setVehicleId(id); setVehicleTitle(entity.title); }}
        onClose={() => setVehiclePickerOpen(false)}
        emptyLabel="Stokta araç yok"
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
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: 'rgba(34,211,165,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  price: { ...typography.bodyStrong, color: palette.success, fontVariant: ['tabular-nums'] },
  date: { ...typography.caption, color: palette.textMuted, fontWeight: '500' },
  hint: { ...typography.caption, color: palette.textSubtle, textAlign: 'center', marginTop: -spacing.xs },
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
