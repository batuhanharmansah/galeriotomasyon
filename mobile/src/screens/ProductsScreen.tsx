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
import { FormSheet, HeaderActionButton, LabeledInput } from '../components/FormSheet';
import { LoadMoreFooter } from '../components/LoadMoreFooter';
import { usePaginatedResource } from '../hooks/usePaginatedResource';
import { useAuth } from '../auth/AuthContext';
import { adjustProductStock, createProduct, deleteProduct, listProducts, updateProduct, type Product } from '../api';
import { palette, radius, spacing, typography } from '../theme';

export function ProductsScreen() {
  const { token, tenantId, hasPermission } = useAuth();
  const canManage = hasPermission('products.manage');
  const canFin = hasPermission('financials.view');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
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
  } = usePaginatedResource((t, tid, page) => listProducts(t, tid, page));

  return (
    <Screen refreshing={refreshing} onRefresh={reload} onEndReached={loadMore}>
      <Header
        title="Ürün Yönetimi"
        subtitle={`${totalCount ?? items.length} ürün`}
        right={canManage ? <HeaderActionButton label="Ekle" onPress={() => { setEditing(null); setSheetOpen(true); }} /> : undefined}
      />
      <ErrorBanner message={error} />

      {loading && items.length === 0 ? (
        <View style={styles.loader}><ActivityIndicator color={palette.brandGlow} /></View>
      ) : items.length === 0 ? (
        <Card><Empty title="Ürün yok" hint="Yedek parça/aksesuar gibi araç dışı ürünlerinizi buradan yönetin." iconName="cube-outline" /></Card>
      ) : (
        <Card padded={false}>
          {items.map((p, idx) => (
            <View key={p.id}>
              <ListRow
                onPress={canManage ? () => { setEditing(p); setSheetOpen(true); } : undefined}
                leading={<View style={styles.iconCircle}><Ionicons name="cube-outline" size={20} color={palette.brandGlow} /></View>}
                title={p.name}
                subtitle={[p.sku, p.category, `${p.stock_quantity ?? 0} ${p.unit ?? 'adet'} stok`].filter(Boolean).join(' · ')}
                right={p.sale_price != null ? <Text style={styles.amount}>{formatMoney(p.sale_price)} ₺</Text> : undefined}
              />
              {idx < items.length - 1 ? <View style={listDivider} /> : null}
            </View>
          ))}
        </Card>
      )}
      <LoadMoreFooter loading={loadingMore} error={loadMoreError} onRetry={retryLoadMore} />

      <ProductFormSheet
        visible={sheetOpen}
        product={editing}
        canFin={canFin}
        onClose={() => setSheetOpen(false)}
        onSaved={() => { setSheetOpen(false); void reload(); }}
        token={token}
        tenantId={tenantId}
      />
    </Screen>
  );
}

function ProductFormSheet({
  visible, product, canFin, onClose, onSaved, token, tenantId,
}: {
  visible: boolean; product: Product | null; canFin: boolean; onClose: () => void; onSaved: () => void; token: string | null; tenantId: number | null;
}) {
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [unit, setUnit] = useState('adet');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [stockQuantity, setStockQuantity] = useState('');
  const [category, setCategory] = useState('');
  const [brand, setBrand] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [adjustAmount, setAdjustAmount] = useState('');

  useEffect(() => {
    if (!visible) return;
    setName(product?.name ?? '');
    setSku(product?.sku ?? '');
    setUnit(product?.unit ?? 'adet');
    setPurchasePrice(product?.purchase_price != null ? String(product.purchase_price) : '');
    setSalePrice(product?.sale_price != null ? String(product.sale_price) : '');
    setStockQuantity(product?.stock_quantity != null ? String(product.stock_quantity) : '');
    setCategory(product?.category ?? '');
    setBrand(product?.brand ?? '');
    setAdjustAmount('');
    setSaving(false);
    setDeleting(false);
  }, [visible, product]);

  const submit = useCallback(async () => {
    if (!token || !tenantId) return;
    if (!name.trim()) {
      Alert.alert('Eksik bilgi', 'Ürün adı zorunludur.');
      return;
    }
    const body = {
      name: name.trim(),
      sku: sku.trim() || null,
      unit: unit.trim() || 'adet',
      category: category.trim() || null,
      brand: brand.trim() || null,
      ...(product ? {} : { stock_quantity: stockQuantity ? parseFloat(stockQuantity.replace(',', '.')) : 0 }),
      ...(canFin
        ? {
            purchase_price: purchasePrice ? parseFloat(purchasePrice.replace(',', '.')) : null,
            sale_price: salePrice ? parseFloat(salePrice.replace(',', '.')) : null,
          }
        : {}),
    };
    setSaving(true);
    try {
      if (product) await updateProduct(token, tenantId, product.id, body);
      else await createProduct(token, tenantId, body as { name: string });
      onSaved();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }, [token, tenantId, name, sku, unit, category, brand, stockQuantity, purchasePrice, salePrice, canFin, product, onSaved]);

  const remove = useCallback(() => {
    if (!token || !tenantId || !product) return;
    Alert.alert('Sil', `"${product.name}" silinsin mi?`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: async () => {
        setDeleting(true);
        try {
          await deleteProduct(token, tenantId, product.id);
          onSaved();
        } catch (e) {
          Alert.alert('Hata', e instanceof Error ? e.message : 'Silinemedi.');
        } finally {
          setDeleting(false);
        }
      } },
    ]);
  }, [token, tenantId, product, onSaved]);

  const adjustStock = useCallback(
    async (direction: 'in' | 'out') => {
      if (!token || !tenantId || !product) return;
      const qty = parseFloat(adjustAmount.replace(',', '.'));
      if (Number.isNaN(qty) || qty <= 0) {
        Alert.alert('Eksik bilgi', 'Pozitif bir miktar giriniz.');
        return;
      }
      try {
        await adjustProductStock(token, tenantId, product.id, { direction, quantity: qty });
        setAdjustAmount('');
        onSaved();
      } catch (e) {
        Alert.alert('Hata', e instanceof Error ? e.message : 'İşlenemedi.');
      }
    },
    [token, tenantId, product, adjustAmount, onSaved],
  );

  return (
    <FormSheet
      visible={visible}
      title={product ? 'Ürünü düzenle' : 'Ürün ekle'}
      onClose={onClose}
      onSave={submit}
      saving={saving}
      onDelete={product ? remove : undefined}
      deleting={deleting}
      deleteLabel="Ürünü sil"
    >
      <LabeledInput label="Ürün adı *" value={name} onChangeText={setName} placeholder="Örn. Fren balatası" />
      <LabeledInput label="SKU / Stok kodu" value={sku} onChangeText={setSku} placeholder="—" />
      <LabeledInput label="Birim" value={unit} onChangeText={setUnit} placeholder="adet" />
      <LabeledInput label="Kategori" value={category} onChangeText={setCategory} placeholder="—" />
      <LabeledInput label="Marka" value={brand} onChangeText={setBrand} placeholder="—" />
      {canFin ? (
        <>
          <LabeledInput label="Alış fiyatı (₺)" value={purchasePrice} onChangeText={setPurchasePrice} placeholder="0" keyboardType="decimal-pad" />
          <LabeledInput label="Satış fiyatı (₺)" value={salePrice} onChangeText={setSalePrice} placeholder="0" keyboardType="decimal-pad" />
        </>
      ) : null}
      {!product ? (
        <LabeledInput label="Başlangıç stok miktarı" value={stockQuantity} onChangeText={setStockQuantity} placeholder="0" keyboardType="decimal-pad" />
      ) : (
        <View style={{ gap: spacing.sm }}>
          <Text style={styles.stockLabel}>Stok: {product.stock_quantity ?? 0} {product.unit ?? 'adet'}</Text>
          <LabeledInput label="Stok girişi/çıkışı miktarı" value={adjustAmount} onChangeText={setAdjustAmount} placeholder="0" keyboardType="decimal-pad" />
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Pressable onPress={() => void adjustStock('in')} style={({ pressed }) => [styles.stockBtn, styles.stockBtnIn, pressed && { opacity: 0.8 }]}>
              <Text style={styles.stockBtnText}>Stok girişi yap</Text>
            </Pressable>
            <Pressable onPress={() => void adjustStock('out')} style={({ pressed }) => [styles.stockBtn, styles.stockBtnOut, pressed && { opacity: 0.8 }]}>
              <Text style={styles.stockBtnText}>Stok çıkışı yap</Text>
            </Pressable>
          </View>
        </View>
      )}
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  loader: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  iconCircle: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: 'rgba(99,102,241,0.18)', alignItems: 'center', justifyContent: 'center' },
  amount: { ...typography.bodyStrong, color: palette.textStrong, fontVariant: ['tabular-nums'] },
  stockLabel: { ...typography.caption, color: palette.textMuted, fontWeight: '600' },
  stockBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: radius.md, borderWidth: 1 },
  stockBtnIn: { backgroundColor: 'rgba(34,211,165,0.14)', borderColor: 'rgba(52,211,153,0.35)' },
  stockBtnOut: { backgroundColor: 'rgba(248,113,113,0.14)', borderColor: 'rgba(248,113,113,0.35)' },
  stockBtnText: { ...typography.caption, color: palette.textStrong, fontWeight: '700' },
});
