import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { Screen } from '../components/Screen';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { ListRow, listDivider } from '../components/ListRow';
import { Badge } from '../components/Badge';
import { Empty } from '../components/Empty';
import { ErrorBanner } from '../components/ErrorBanner';
import { formatMoney } from '../components/MoneyText';
import { FormSheet, HeaderActionButton, LabeledInput, EnumPicker } from '../components/FormSheet';
import { LoadMoreFooter } from '../components/LoadMoreFooter';
import { usePaginatedResource } from '../hooks/usePaginatedResource';
import { useAuth } from '../auth/AuthContext';
import {
  createInstrument,
  deleteInstrument,
  deleteInstrumentDocument,
  listInstrumentDocuments,
  listInstruments,
  updateInstrument,
  uploadInstrumentDocuments,
  type Instrument,
  type InstrumentInput,
  type VehicleDocument,
} from '../api';
import {
  INSTRUMENT_DIRECTION_LABELS,
  INSTRUMENT_STATUS_BADGE,
  INSTRUMENT_STATUS_LABELS,
  INSTRUMENT_TYPE_LABELS,
  labelOf,
} from '../labels';
import { palette, radius, spacing, typography } from '../theme';

export function InstrumentsScreen() {
  const { token, tenantId, hasPermission } = useAuth();
  const canManage = hasPermission('instruments.manage');
  const canFin = hasPermission('financials.view');
  const {
    items,
    total,
    loading,
    refreshing,
    loadingMore,
    loadMoreError,
    error,
    loadMore,
    retryLoadMore,
    reload,
  } = usePaginatedResource((t, tid, page) => listInstruments(t, tid, page));
  const pending = items.filter((x) => x.status === 'pending');
  const pendingTotal = pending.reduce((a, x) => a + Number(x.amount || 0), 0);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Instrument | null>(null);

  const openCreate = useCallback(() => {
    setEditing(null);
    setSheetOpen(true);
  }, []);
  const openEdit = useCallback((it: Instrument) => {
    setEditing(it);
    setSheetOpen(true);
  }, []);

  return (
    <Screen refreshing={refreshing} onRefresh={reload} onEndReached={loadMore}>
      <Header
        title="Çek & senet"
        subtitle={`${total ?? items.length} kayıt · yüklenenlerde ${pending.length} bekleyen (${formatMoney(pendingTotal)} ₺)`}
        right={canManage ? <HeaderActionButton label="Ekle" onPress={openCreate} /> : undefined}
      />
      <ErrorBanner message={error} />

      {loading && items.length === 0 ? (
        <View style={styles.loader}>
          <ActivityIndicator color={palette.brandGlow} />
        </View>
      ) : items.length === 0 ? (
        <Card>
          <Empty title="Kayıt yok" iconName="document-text-outline" />
        </Card>
      ) : (
        <Card padded={false}>
          {items.map((it, idx) => (
            <View key={it.id}>
              <InstrumentRow it={it} onPress={canManage ? () => openEdit(it) : undefined} />
              {idx < items.length - 1 ? <View style={listDivider} /> : null}
            </View>
          ))}
        </Card>
      )}
      <LoadMoreFooter loading={loadingMore} error={loadMoreError} onRetry={retryLoadMore} />

      <InstrumentFormSheet
        visible={sheetOpen}
        instrument={editing}
        canFin={canFin}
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

function InstrumentRow({ it, onPress }: { it: Instrument; onPress?: () => void }) {
  const isReceived = it.direction === 'received';
  const title = `${it.party_name} · ${labelOf(INSTRUMENT_TYPE_LABELS, it.instrument_type)}`;
  const sub = [
    labelOf(INSTRUMENT_DIRECTION_LABELS, it.direction),
    it.serial_number,
    it.due_date ? 'Vade: ' + new Date(it.due_date).toLocaleDateString('tr-TR') : undefined,
  ]
    .filter(Boolean)
    .join(' · ');
  const badge = INSTRUMENT_STATUS_BADGE[it.status] ?? { bg: 'rgba(148,163,184,0.2)', fg: '#cbd5e1' };
  return (
    <ListRow
      onPress={onPress}
      leading={
        <View style={[styles.iconCircle, { backgroundColor: isReceived ? 'rgba(34,211,165,0.18)' : 'rgba(248,113,113,0.18)' }]}>
          <Ionicons name="reader-outline" size={20} color={isReceived ? palette.success : palette.danger} />
        </View>
      }
      title={title}
      subtitle={sub || undefined}
      right={
        <View style={{ alignItems: 'flex-end', gap: 6 }}>
          <Text style={[styles.amount, { color: isReceived ? palette.success : palette.danger }]}>
            {it.amount != null ? `${formatMoney(it.amount)} ₺` : '—'}
          </Text>
          <Badge label={labelOf(INSTRUMENT_STATUS_LABELS, it.status)} bg={badge.bg} fg={badge.fg} />
        </View>
      }
    />
  );
}

function InstrumentFormSheet({
  visible,
  instrument,
  canFin,
  onClose,
  onSaved,
  token,
  tenantId,
}: {
  visible: boolean;
  instrument: Instrument | null;
  canFin: boolean;
  onClose: () => void;
  onSaved: () => void;
  token: string | null;
  tenantId: number | null;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [direction, setDirection] = useState<'received' | 'given'>('received');
  const [instrumentType, setInstrumentType] = useState<'check' | 'promissory_note'>('check');
  const [partyName, setPartyName] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(today);
  const [status, setStatus] = useState<'pending' | 'paid' | 'bounced' | 'cancelled'>('pending');
  const [bankName, setBankName] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [documents, setDocuments] = useState<VehicleDocument[]>([]);
  const [uploadingDocs, setUploadingDocs] = useState(false);

  const reloadDocuments = useCallback(async () => {
    if (!token || !tenantId || !instrument) return;
    try {
      const res = await listInstrumentDocuments(token, tenantId, instrument.id);
      setDocuments(res.data);
    } catch {
      /* sessizce yut, belge listesi ikincil bilgi */
    }
  }, [token, tenantId, instrument]);

  useEffect(() => {
    if (!visible) return;
    setDirection((instrument?.direction as 'received' | 'given') ?? 'received');
    setInstrumentType((instrument?.instrument_type as 'check' | 'promissory_note') ?? 'check');
    setPartyName(instrument?.party_name ?? '');
    setAmount(instrument?.amount != null ? String(instrument.amount) : '');
    setDueDate(instrument?.due_date ? instrument.due_date.slice(0, 10) : today);
    setStatus((instrument?.status as 'pending' | 'paid' | 'bounced' | 'cancelled') ?? 'pending');
    setBankName(instrument?.bank_name ?? '');
    setSerialNumber(instrument?.serial_number ?? '');
    setNotes(instrument?.notes ?? '');
    setSaving(false);
    setDeleting(false);
    setDocuments([]);
    if (instrument) void reloadDocuments();
  }, [visible, instrument, today, reloadDocuments]);

  const addDocuments = useCallback(async () => {
    if (!token || !tenantId || !instrument) return;
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/jpeg', 'image/png', 'image/heic', 'image/heif'],
        multiple: true,
        copyToCacheDirectory: true,
      });
      if (result.canceled || result.assets.length === 0) return;
      setUploadingDocs(true);
      const files = result.assets.map((a) => ({ uri: a.uri, name: a.name, type: a.mimeType || 'application/octet-stream' }));
      await uploadInstrumentDocuments(token, tenantId, instrument.id, files);
      await reloadDocuments();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Belge yüklenemedi.');
    } finally {
      setUploadingDocs(false);
    }
  }, [token, tenantId, instrument, reloadDocuments]);

  const removeDocument = useCallback(
    (docId: number) => {
      if (!token || !tenantId || !instrument) return;
      Alert.alert('Sil', 'Bu belge silinsin mi?', [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteInstrumentDocument(token, tenantId, instrument.id, docId);
              await reloadDocuments();
            } catch (e) {
              Alert.alert('Hata', e instanceof Error ? e.message : 'Silinemedi.');
            }
          },
        },
      ]);
    },
    [token, tenantId, instrument, reloadDocuments],
  );

  const submit = useCallback(async () => {
    if (!token || !tenantId) return;
    if (!partyName.trim() || !dueDate) {
      Alert.alert('Eksik bilgi', 'Taraf adı ve vade tarihi zorunludur.');
      return;
    }
    if (canFin && !amount) {
      Alert.alert('Eksik bilgi', 'Tutar zorunludur.');
      return;
    }
    const body: InstrumentInput = {
      direction,
      instrument_type: instrumentType,
      party_name: partyName.trim(),
      due_date: dueDate,
      status,
      bank_name: bankName.trim() || null,
      serial_number: serialNumber.trim() || null,
      notes: notes.trim() || null,
    };
    if (canFin) {
      body.amount = parseFloat(amount);
    }
    setSaving(true);
    try {
      if (instrument) {
        await updateInstrument(token, tenantId, instrument.id, body);
      } else {
        await createInstrument(token, tenantId, body);
      }
      onSaved();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }, [token, tenantId, direction, instrumentType, partyName, amount, dueDate, status, bankName, serialNumber, notes, canFin, instrument, onSaved]);

  const remove = useCallback(() => {
    if (!token || !tenantId || !instrument) return;
    Alert.alert('Sil', 'Bu kayıt silinsin mi?', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            await deleteInstrument(token, tenantId, instrument.id);
            onSaved();
          } catch (e) {
            Alert.alert('Hata', e instanceof Error ? e.message : 'Silinemedi.');
          } finally {
            setDeleting(false);
          }
        },
      },
    ]);
  }, [token, tenantId, instrument, onSaved]);

  return (
    <FormSheet
      visible={visible}
      title={instrument ? 'Kaydı düzenle' : 'Çek/senet ekle'}
      onClose={onClose}
      onSave={submit}
      saving={saving}
      onDelete={instrument ? remove : undefined}
      deleteLabel="Kaydı sil"
      deleting={deleting}
    >
      <EnumPicker label="Yön" value={direction} options={INSTRUMENT_DIRECTION_LABELS} onChange={(v) => setDirection(v as 'received' | 'given')} />
      <EnumPicker label="Tür" value={instrumentType} options={INSTRUMENT_TYPE_LABELS} onChange={(v) => setInstrumentType(v as 'check' | 'promissory_note')} />
      <LabeledInput label="Taraf adı *" value={partyName} onChangeText={setPartyName} placeholder="Kişi/kurum adı" />
      {canFin ? (
        <LabeledInput label="Tutar (₺) *" value={amount} onChangeText={setAmount} placeholder="0" keyboardType="decimal-pad" />
      ) : null}
      <LabeledInput label="Vade tarihi (YYYY-AA-GG) *" value={dueDate} onChangeText={setDueDate} placeholder={today} />
      <EnumPicker label="Durum" value={status} options={INSTRUMENT_STATUS_LABELS} onChange={(v) => setStatus(v as typeof status)} />
      <LabeledInput label="Banka" value={bankName} onChangeText={setBankName} placeholder="—" />
      <LabeledInput label="Seri no" value={serialNumber} onChangeText={setSerialNumber} placeholder="—" />
      <LabeledInput label="Not" value={notes} onChangeText={setNotes} placeholder="—" multiline />
      {instrument ? (
        <View style={{ gap: spacing.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={styles.docTitle}>Belgeler ({documents.length})</Text>
            <Pressable onPress={addDocuments} disabled={uploadingDocs} style={({ pressed }) => [styles.docAddBtn, (pressed || uploadingDocs) && { opacity: 0.8 }]}>
              {uploadingDocs ? <ActivityIndicator color={palette.textStrong} size="small" /> : <Ionicons name="add" size={16} color={palette.textStrong} />}
              <Text style={styles.docAddBtnText}>Ekle</Text>
            </Pressable>
          </View>
          {documents.map((d) => (
            <View key={d.id} style={styles.docRow}>
              <Ionicons name={(d.mime || '').includes('pdf') ? 'document-text-outline' : 'image-outline'} size={18} color={palette.info} />
              <Text style={styles.docName} numberOfLines={1}>{d.original_name || 'Belge'}</Text>
              <Pressable onPress={() => removeDocument(d.id)} hitSlop={8}>
                <Ionicons name="trash-outline" size={16} color="#fca5a5" />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  loader: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  iconCircle: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  amount: { ...typography.bodyStrong, fontVariant: ['tabular-nums'] },
  docTitle: { ...typography.caption, color: palette.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: '700' },
  docAddBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.pill,
    backgroundColor: 'rgba(59,130,246,0.18)', borderWidth: 1, borderColor: 'rgba(96,165,250,0.35)',
  },
  docAddBtnText: { ...typography.caption, color: palette.textStrong, fontWeight: '700' },
  docRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md,
    backgroundColor: palette.bgSoft, borderWidth: 1, borderColor: palette.surfaceBorder,
  },
  docName: { ...typography.body, color: palette.textStrong, flex: 1 },
});
