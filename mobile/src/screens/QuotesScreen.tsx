import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { ListRow, listDivider } from '../components/ListRow';
import { Badge } from '../components/Badge';
import { Empty } from '../components/Empty';
import { ErrorBanner } from '../components/ErrorBanner';
import { formatMoney } from '../components/MoneyText';
import { ChipSelect, FormSheet, HeaderActionButton, LabeledInput, EnumPicker } from '../components/FormSheet';
import { EntityPickerModal } from '../components/EntityPickerModal';
import { LoadMoreFooter } from '../components/LoadMoreFooter';
import { usePaginatedResource } from '../hooks/usePaginatedResource';
import { useContactPickerLoader } from '../hooks/usePickerLoaders';
import { useAuth } from '../auth/AuthContext';
import { createQuote, deleteQuote, listQuotes, updateQuote, type Quote, type QuoteItem } from '../api';
import { palette, radius, spacing, typography } from '../theme';

const STATUS_LABELS: Record<string, string> = { draft: 'Taslak', sent: 'Gönderildi', accepted: 'Kabul edildi', rejected: 'Reddedildi' };
const STATUS_BADGE: Record<string, { bg: string; fg: string }> = {
  draft: { bg: 'rgba(148,163,184,0.2)', fg: '#cbd5e1' },
  sent: { bg: 'rgba(56,189,248,0.18)', fg: '#7dd3fc' },
  accepted: { bg: 'rgba(34,211,165,0.18)', fg: '#34d399' },
  rejected: { bg: 'rgba(248,113,113,0.18)', fg: '#fca5a5' },
};

export function QuotesScreen() {
  const { token, tenantId, hasPermission } = useAuth();
  const canManage = hasPermission('quotes.manage');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Quote | null>(null);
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
  } = usePaginatedResource((t, tid, page) => listQuotes(t, tid, page));

  const remove = useCallback(
    (q: Quote) => {
      if (!token || !tenantId) return;
      Alert.alert('Sil', `"${q.title}" teklifi silinsin mi?`, [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Sil', style: 'destructive', onPress: async () => {
          try {
            await deleteQuote(token, tenantId, q.id);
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
    <Screen refreshing={refreshing} onRefresh={reload} onEndReached={loadMore}>
      <Header
        title="Teklif Yönetimi"
        subtitle={`${totalCount ?? items.length} teklif`}
        right={canManage ? <HeaderActionButton label="Ekle" onPress={() => { setEditing(null); setSheetOpen(true); }} /> : undefined}
      />
      <ErrorBanner message={error} />

      {loading && items.length === 0 ? (
        <View style={styles.loader}><ActivityIndicator color={palette.brandGlow} /></View>
      ) : items.length === 0 ? (
        <Card><Empty title="Teklif yok" iconName="document-text-outline" /></Card>
      ) : (
        <Card padded={false}>
          {items.map((q, idx) => {
            const badge = STATUS_BADGE[q.status] ?? STATUS_BADGE.draft;
            return (
              <View key={q.id}>
                <ListRow
                  onPress={canManage ? () => { setEditing(q); setSheetOpen(true); } : undefined}
                  leading={<View style={styles.iconCircle}><Ionicons name="document-text-outline" size={20} color={palette.brandGlow} /></View>}
                  title={q.title}
                  subtitle={q.contact?.name}
                  right={
                    <View style={{ alignItems: 'flex-end', gap: 6 }}>
                      <Text style={styles.amount}>{q.total != null ? `${formatMoney(q.total)} ₺` : '—'}</Text>
                      <Badge label={STATUS_LABELS[q.status] ?? q.status} bg={badge.bg} fg={badge.fg} />
                    </View>
                  }
                />
                {idx < items.length - 1 ? <View style={listDivider} /> : null}
              </View>
            );
          })}
        </Card>
      )}
      <LoadMoreFooter loading={loadingMore} error={loadMoreError} onRetry={retryLoadMore} />
      {canManage && items.length > 0 ? <Text style={styles.hint}>Silmek için teklife dokunup düzenle sayfasındaki "Teklifi sil" butonunu kullanın.</Text> : null}

      <QuoteFormSheet
        visible={sheetOpen}
        quote={editing}
        onClose={() => setSheetOpen(false)}
        onSaved={() => { setSheetOpen(false); void reload(); }}
        onDelete={editing ? () => remove(editing) : undefined}
        token={token}
        tenantId={tenantId}
      />
    </Screen>
  );
}

type DraftItem = { description: string; quantity: string; unit: string; unit_price: string };

function QuoteFormSheet({
  visible, quote, onClose, onSaved, onDelete, token, tenantId,
}: {
  visible: boolean;
  quote: Quote | null;
  onClose: () => void;
  onSaved: () => void;
  onDelete?: () => void;
  token: string | null;
  tenantId: number | null;
}) {
  const { hasPermission } = useAuth();
  const canFin = hasPermission('financials.view');
  const [title, setTitle] = useState('');
  const [contactId, setContactId] = useState<number | null>(null);
  const [status, setStatus] = useState('draft');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<DraftItem[]>([{ description: '', quantity: '1', unit: 'adet', unit_price: '' }]);
  const [contactPickerOpen, setContactPickerOpen] = useState(false);
  const [contactTitle, setContactTitle] = useState<string | undefined>();
  const loadContacts = useContactPickerLoader();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setTitle(quote?.title ?? '');
    setContactId(quote?.contact_id ?? null);
    setContactTitle(quote?.contact?.name);
    setStatus(quote?.status ?? 'draft');
    setNotes(quote?.notes ?? '');
    setItems(
      quote?.items?.length
        ? quote.items.map((i) => ({ description: i.description, quantity: String(i.quantity), unit: i.unit ?? 'adet', unit_price: i.unit_price != null ? String(i.unit_price) : '' }))
        : [{ description: '', quantity: '1', unit: 'adet', unit_price: '' }],
    );
    setSaving(false);
  }, [visible, quote]);

  const updateItem = (idx: number, patch: Partial<DraftItem>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };
  const addItem = () => setItems((prev) => [...prev, { description: '', quantity: '1', unit: 'adet', unit_price: '' }]);
  const removeItem = (idx: number) => setItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));

  const total = items.reduce((sum, it) => sum + (parseFloat(it.quantity.replace(',', '.')) || 0) * (parseFloat(it.unit_price.replace(',', '.')) || 0), 0);

  const submit = useCallback(async () => {
    if (!token || !tenantId) return;
    if (!title.trim() || items.some((it) => !it.description.trim())) {
      Alert.alert('Eksik bilgi', 'Başlık ve tüm kalem açıklamaları zorunludur.');
      return;
    }
    const payloadItems: QuoteItem[] = items.map((it) => ({
      description: it.description.trim(),
      quantity: parseFloat(it.quantity.replace(',', '.')) || 1,
      unit: it.unit.trim() || 'adet',
      unit_price: canFin ? parseFloat((it.unit_price || '0').replace(',', '.')) : 0,
    }));
    setSaving(true);
    try {
      if (quote) {
        await updateQuote(token, tenantId, quote.id, { title: title.trim(), contact_id: contactId, status, notes: notes.trim() || null, items: payloadItems });
      } else {
        await createQuote(token, tenantId, { title: title.trim(), contact_id: contactId, status, notes: notes.trim() || null, items: payloadItems });
      }
      onSaved();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }, [token, tenantId, title, contactId, status, notes, items, canFin, quote, onSaved]);

  return (
    <>
      <FormSheet
        visible={visible}
        title={quote ? 'Teklifi düzenle' : 'Yeni teklif'}
        onClose={onClose}
        onSave={submit}
        saving={saving}
        onDelete={onDelete}
        deleteLabel="Teklifi sil"
      >
        <LabeledInput label="Teklif başlığı *" value={title} onChangeText={setTitle} placeholder="Örn. 2026 Yedek Parça Teklifi" />
        <View>
          <Text style={styles.inputLabel}>Cari (opsiyonel)</Text>
          <Pressable onPress={() => setContactPickerOpen(true)} style={styles.pickerField}>
            <Text style={styles.pickerFieldText}>{contactTitle ?? 'Seçili değil'}</Text>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </Pressable>
        </View>
        <EnumPicker label="Durum" value={status} options={STATUS_LABELS} onChange={setStatus} />

        <Text style={styles.sectionTitle}>Teklif kalemleri</Text>
        {items.map((it, idx) => (
          <View key={idx} style={styles.itemBox}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.itemIndex}>Kalem {idx + 1}</Text>
              {items.length > 1 ? (
                <Pressable onPress={() => removeItem(idx)} hitSlop={8}>
                  <Ionicons name="trash-outline" size={16} color="#fca5a5" />
                </Pressable>
              ) : null}
            </View>
            <LabeledInput label="Açıklama *" value={it.description} onChangeText={(v) => updateItem(idx, { description: v })} placeholder="Ürün/hizmet adı" />
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <LabeledInput label="Miktar" value={it.quantity} onChangeText={(v) => updateItem(idx, { quantity: v })} placeholder="1" keyboardType="decimal-pad" />
              </View>
              <View style={{ flex: 1 }}>
                <LabeledInput label="Birim" value={it.unit} onChangeText={(v) => updateItem(idx, { unit: v })} placeholder="adet" />
              </View>
            </View>
            {canFin ? (
              <LabeledInput label="Birim fiyat (₺)" value={it.unit_price} onChangeText={(v) => updateItem(idx, { unit_price: v })} placeholder="0" keyboardType="decimal-pad" />
            ) : null}
          </View>
        ))}
        <Pressable onPress={addItem} style={({ pressed }) => [styles.addItemBtn, pressed && { opacity: 0.8 }]}>
          <Ionicons name="add" size={16} color={palette.textStrong} />
          <Text style={styles.addItemBtnText}>Yeni kalem ekle</Text>
        </Pressable>
        {canFin ? <Text style={styles.totalText}>Toplam: {formatMoney(total)} ₺</Text> : null}
        <LabeledInput label="Notlar / Şartlar" value={notes} onChangeText={setNotes} placeholder="—" multiline />
      </FormSheet>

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
  iconCircle: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: 'rgba(99,102,241,0.18)', alignItems: 'center', justifyContent: 'center' },
  amount: { ...typography.bodyStrong, color: palette.textStrong, fontVariant: ['tabular-nums'] },
  hint: { ...typography.caption, color: palette.textSubtle, textAlign: 'center', marginTop: -spacing.xs },
  inputLabel: { ...typography.caption, color: palette.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  pickerField: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: palette.bgSoft, borderWidth: 1, borderColor: palette.surfaceBorder, borderRadius: radius.md,
    paddingHorizontal: spacing.md, paddingVertical: 12,
  },
  pickerFieldText: { color: palette.textStrong, fontSize: 15, fontWeight: '500' },
  sectionTitle: { ...typography.overline, color: palette.textMuted, marginTop: spacing.sm },
  itemBox: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: palette.bgSoft, borderWidth: 1, borderColor: palette.surfaceBorder },
  itemIndex: { ...typography.caption, color: palette.textMuted, fontWeight: '700' },
  addItemBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 10, borderRadius: radius.md, borderWidth: 1, borderColor: palette.surfaceBorderStrong, borderStyle: 'dashed',
  },
  addItemBtnText: { ...typography.caption, color: palette.textStrong, fontWeight: '700' },
  totalText: { ...typography.bodyStrong, color: palette.textStrong, textAlign: 'right' },
});
