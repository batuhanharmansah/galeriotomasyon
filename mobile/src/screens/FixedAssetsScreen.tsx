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
import { FormSheet, HeaderActionButton, LabeledInput } from '../components/FormSheet';
import { LoadMoreFooter } from '../components/LoadMoreFooter';
import { usePaginatedResource } from '../hooks/usePaginatedResource';
import { useAuth } from '../auth/AuthContext';
import { createFixedAsset, deleteFixedAsset, listFixedAssets, updateFixedAsset, type FixedAsset } from '../api';
import { palette, radius, spacing, typography } from '../theme';

export function FixedAssetsScreen() {
  const { token, tenantId, hasPermission } = useAuth();
  const canManage = hasPermission('fixed_assets.manage');
  const canFin = hasPermission('financials.view');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<FixedAsset | null>(null);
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
  } = usePaginatedResource((t, tid, page) => listFixedAssets(t, tid, page));

  return (
    <Screen refreshing={refreshing} onRefresh={reload} onEndReached={loadMore}>
      <Header
        title="Demirbaş Takibi"
        subtitle={`${totalCount ?? items.length} kayıt`}
        right={canManage ? <HeaderActionButton label="Ekle" onPress={() => { setEditing(null); setSheetOpen(true); }} /> : undefined}
      />
      <ErrorBanner message={error} />

      {loading && items.length === 0 ? (
        <View style={styles.loader}><ActivityIndicator color={palette.brandGlow} /></View>
      ) : items.length === 0 ? (
        <Card><Empty title="Demirbaş yok" hint="Gayrimenkul, araç, ofis eşyası gibi varlıklarınızı kaydedin." iconName="business-outline" /></Card>
      ) : (
        <Card padded={false}>
          {items.map((a, idx) => (
            <View key={a.id}>
              <ListRow
                onPress={canManage ? () => { setEditing(a); setSheetOpen(true); } : undefined}
                leading={<View style={styles.iconCircle}><Ionicons name="business-outline" size={20} color={palette.brandGlow} /></View>}
                title={a.name}
                subtitle={[a.category, a.purchase_date ? new Date(a.purchase_date).toLocaleDateString('tr-TR') : undefined].filter(Boolean).join(' · ')}
                right={a.current_value != null ? <Text style={styles.amount}>{formatMoney(a.current_value)} ₺</Text> : undefined}
              />
              {idx < items.length - 1 ? <View style={listDivider} /> : null}
            </View>
          ))}
        </Card>
      )}
      <LoadMoreFooter loading={loadingMore} error={loadMoreError} onRetry={retryLoadMore} />

      <AssetFormSheet
        visible={sheetOpen}
        asset={editing}
        canFin={canFin}
        onClose={() => setSheetOpen(false)}
        onSaved={() => { setSheetOpen(false); void reload(); }}
        token={token}
        tenantId={tenantId}
      />
    </Screen>
  );
}

function AssetFormSheet({
  visible, asset, canFin, onClose, onSaved, token, tenantId,
}: {
  visible: boolean; asset: FixedAsset | null; canFin: boolean; onClose: () => void; onSaved: () => void; token: string | null; tenantId: number | null;
}) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [currentValue, setCurrentValue] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setName(asset?.name ?? '');
    setCategory(asset?.category ?? '');
    setPurchasePrice(asset?.purchase_price != null ? String(asset.purchase_price) : '');
    setPurchaseDate(asset?.purchase_date ? asset.purchase_date.slice(0, 10) : '');
    setCurrentValue(asset?.current_value != null ? String(asset.current_value) : '');
    setDescription(asset?.description ?? '');
    setSaving(false);
    setDeleting(false);
  }, [visible, asset]);

  const submit = useCallback(async () => {
    if (!token || !tenantId) return;
    if (!name.trim()) {
      Alert.alert('Eksik bilgi', 'Ad zorunludur.');
      return;
    }
    const body = {
      name: name.trim(),
      category: category.trim() || null,
      description: description.trim() || null,
      purchase_date: purchaseDate || null,
      ...(canFin
        ? {
            purchase_price: purchasePrice ? parseFloat(purchasePrice.replace(',', '.')) : null,
            current_value: currentValue ? parseFloat(currentValue.replace(',', '.')) : null,
          }
        : {}),
    };
    setSaving(true);
    try {
      if (asset) await updateFixedAsset(token, tenantId, asset.id, body);
      else await createFixedAsset(token, tenantId, body as { name: string });
      onSaved();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }, [token, tenantId, name, category, description, purchaseDate, purchasePrice, currentValue, canFin, asset, onSaved]);

  const remove = useCallback(() => {
    if (!token || !tenantId || !asset) return;
    Alert.alert('Sil', `"${asset.name}" silinsin mi?`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: async () => {
        setDeleting(true);
        try {
          await deleteFixedAsset(token, tenantId, asset.id);
          onSaved();
        } catch (e) {
          Alert.alert('Hata', e instanceof Error ? e.message : 'Silinemedi.');
        } finally {
          setDeleting(false);
        }
      } },
    ]);
  }, [token, tenantId, asset, onSaved]);

  return (
    <FormSheet
      visible={visible}
      title={asset ? 'Demirbaşı düzenle' : 'Demirbaş ekle'}
      onClose={onClose}
      onSave={submit}
      saving={saving}
      onDelete={asset ? remove : undefined}
      deleting={deleting}
      deleteLabel="Demirbaşı sil"
    >
      <LabeledInput label="Ad *" value={name} onChangeText={setName} placeholder="Örn. Ofis klimaları" />
      <LabeledInput label="Kategori" value={category} onChangeText={setCategory} placeholder="Örn. Elektronik" />
      <LabeledInput label="Alım tarihi" value={purchaseDate} onChangeText={setPurchaseDate} placeholder="YYYY-AA-GG" />
      {canFin ? (
        <>
          <LabeledInput label="Alış fiyatı (₺)" value={purchasePrice} onChangeText={setPurchasePrice} placeholder="0" keyboardType="decimal-pad" />
          <LabeledInput label="Güncel değer (₺)" value={currentValue} onChangeText={setCurrentValue} placeholder="0" keyboardType="decimal-pad" />
        </>
      ) : null}
      <LabeledInput label="Açıklama" value={description} onChangeText={setDescription} placeholder="—" multiline />
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  loader: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  iconCircle: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: 'rgba(99,102,241,0.18)', alignItems: 'center', justifyContent: 'center' },
  amount: { ...typography.bodyStrong, color: palette.textStrong, fontVariant: ['tabular-nums'] },
});
