import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Card } from '../components/Card';
import { Badge } from '../components/Badge';
import { ErrorBanner } from '../components/ErrorBanner';
import { listDivider } from '../components/ListRow';
import { formatMoney } from '../components/MoneyText';
import { FormSheet, HeaderActionButton, LabeledInput, EnumPicker } from '../components/FormSheet';
import { useAuth } from '../auth/AuthContext';
import {
  createContactMovement,
  deleteContact,
  getContact,
  updateContact,
  type Contact,
  type ContactDetailResponse,
  type ContactMovement,
} from '../api';
import { CONTACT_TYPE_BADGE, CONTACT_TYPE_LABELS, labelOf } from '../labels';
import type { ContactsScreenProps } from '../navigation/types';
import { palette, radius, spacing, typography } from '../theme';

type Props = ContactsScreenProps<'ContactDetail'>;

const ENTRY_TYPE_LABELS: Record<string, string> = {
  collection: 'Tahsilat',
  payment: 'Ödeme',
  invoice: 'Fatura',
  adjustment: 'Düzeltme',
};

export function ContactDetailScreen({ route, navigation }: Props) {
  const { id } = route.params;
  const { token, tenantId, hasPermission } = useAuth();
  const canManage = hasPermission('contacts.manage');

  const [data, setData] = useState<ContactDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [movementOpen, setMovementOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(
    async (mode: 'init' | 'refresh' = 'init') => {
      if (!token || !tenantId) return;
      mode === 'init' ? setLoading(true) : setRefreshing(true);
      setError(null);
      try {
        const res = await getContact(token, tenantId, id);
        setData(res);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Cari yüklenemedi.');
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
    Alert.alert('Cariyi sil', `${data.name} silinsin mi? Bu işlem geri alınamaz.`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            await deleteContact(token, tenantId, id);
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
          <Text style={styles.muted}>Cari bulunamadı.</Text>
        </Card>
      </Screen>
    );
  }

  const badge = CONTACT_TYPE_BADGE[data.type] ?? { bg: 'rgba(148,163,184,0.2)', fg: '#cbd5e1' };
  const bal = Number(data.balance ?? 0);
  const movements = data.movements ?? [];

  return (
    <Screen refreshing={refreshing} onRefresh={() => load('refresh')}>
      <ErrorBanner message={error} />

      <View style={styles.heroHead}>
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={2}>{data.name}</Text>
          <Text style={styles.sub}>{[data.phone, data.email].filter(Boolean).join(' · ') || 'İletişim bilgisi yok'}</Text>
        </View>
        <Badge label={labelOf(CONTACT_TYPE_LABELS, data.type)} bg={badge.bg} fg={badge.fg} />
      </View>

      <Card>
        <Text style={styles.fieldLabel}>Bakiye</Text>
        <Text style={[styles.balance, { color: bal > 0 ? palette.success : bal < 0 ? palette.danger : palette.textStrong }]}>
          {bal > 0 ? '+' : ''}{formatMoney(bal)} ₺
        </Text>
        {data.tax_id ? <Text style={styles.sub}>Vergi no: {data.tax_id}</Text> : null}
        {data.risk_limit_amount != null ? (
          <View style={{ marginTop: spacing.sm }}>
            <Badge
              label={`Risk limiti: ${formatMoney(data.risk_limit_amount)} ₺ ${data.risk_limit_action === 'block' ? '(engeller)' : '(uyarır)'}${bal > Number(data.risk_limit_amount) ? ' — AŞILDI' : ''}`}
              bg={bal > Number(data.risk_limit_amount) ? 'rgba(248,113,113,0.2)' : 'rgba(148,163,184,0.18)'}
              fg={bal > Number(data.risk_limit_amount) ? '#fca5a5' : '#cbd5e1'}
            />
          </View>
        ) : null}
        {data.notes ? <Text style={[styles.sub, { marginTop: spacing.sm }]}>{data.notes}</Text> : null}
      </Card>

      {canManage ? (
        <View style={styles.toolbar}>
          <HeaderActionButton label="Düzenle" icon="create-outline" onPress={() => setEditOpen(true)} />
          <HeaderActionButton label="Hareket ekle" icon="swap-vertical-outline" onPress={() => setMovementOpen(true)} />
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
          {deleting ? <ActivityIndicator color="#fca5a5" size="small" /> : <Text style={styles.dangerBtnText}>Cariyi sil</Text>}
        </Pressable>
      ) : null}

      <EditContactSheet
        visible={editOpen}
        contact={data}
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
        onClose={() => setMovementOpen(false)}
        onSaved={() => {
          setMovementOpen(false);
          void load('refresh');
        }}
        token={token}
        tenantId={tenantId}
        contactId={id}
      />
    </Screen>
  );
}

function MovementRow({ m }: { m: ContactMovement }) {
  const amt = Number(m.amount ?? 0);
  const date = m.occurred_at ? new Date(m.occurred_at).toLocaleDateString('tr-TR') : '';
  return (
    <View style={styles.movementRow}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.movementTitle}>{labelOf(ENTRY_TYPE_LABELS, m.entry_type, m.entry_type)}</Text>
        <Text style={styles.sub} numberOfLines={2}>{[date, m.description].filter(Boolean).join(' · ') || '—'}</Text>
      </View>
      <Text style={[styles.movementAmount, { color: amt >= 0 ? palette.success : palette.danger }]}>
        {amt > 0 ? '+' : ''}{formatMoney(amt)} ₺
      </Text>
    </View>
  );
}

function EditContactSheet({
  visible,
  contact,
  onClose,
  onSaved,
  token,
  tenantId,
}: {
  visible: boolean;
  contact: Contact;
  onClose: () => void;
  onSaved: () => void;
  token: string | null;
  tenantId: number | null;
}) {
  const { hasPermission } = useAuth();
  const canFin = hasPermission('financials.view');
  const [type, setType] = useState(contact.type);
  const [name, setName] = useState(contact.name);
  const [phone, setPhone] = useState(contact.phone ?? '');
  const [email, setEmail] = useState(contact.email ?? '');
  const [taxId, setTaxId] = useState(contact.tax_id ?? '');
  const [notes, setNotes] = useState(contact.notes ?? '');
  const [riskLimitAmount, setRiskLimitAmount] = useState(contact.risk_limit_amount != null ? String(contact.risk_limit_amount) : '');
  const [riskLimitAction, setRiskLimitAction] = useState<'warn' | 'block'>((contact.risk_limit_action as 'warn' | 'block') ?? 'warn');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setType(contact.type);
    setName(contact.name);
    setPhone(contact.phone ?? '');
    setEmail(contact.email ?? '');
    setTaxId(contact.tax_id ?? '');
    setNotes(contact.notes ?? '');
    setRiskLimitAmount(contact.risk_limit_amount != null ? String(contact.risk_limit_amount) : '');
    setRiskLimitAction((contact.risk_limit_action as 'warn' | 'block') ?? 'warn');
    setSaving(false);
  }, [visible, contact]);

  const submit = useCallback(async () => {
    if (!token || !tenantId) return;
    if (!name.trim()) {
      Alert.alert('Eksik bilgi', 'Ad zorunludur.');
      return;
    }
    setSaving(true);
    try {
      await updateContact(token, tenantId, contact.id, {
        type,
        name: name.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        tax_id: taxId.trim() || null,
        notes: notes.trim() || null,
        ...(canFin
          ? {
              risk_limit_amount: riskLimitAmount ? parseFloat(riskLimitAmount.replace(',', '.')) : null,
              risk_limit_action: riskLimitAction,
            }
          : {}),
      });
      onSaved();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }, [token, tenantId, contact.id, type, name, phone, email, taxId, notes, riskLimitAmount, riskLimitAction, canFin, onSaved]);

  return (
    <FormSheet visible={visible} title="Cariyi düzenle" onClose={onClose} onSave={submit} saving={saving}>
      <EnumPicker label="Tür" value={type} options={CONTACT_TYPE_LABELS} onChange={setType} />
      <LabeledInput label="Ad *" value={name} onChangeText={setName} placeholder="Kişi/kurum adı" />
      <LabeledInput label="Telefon" value={phone} onChangeText={setPhone} placeholder="—" keyboardType="phone-pad" />
      <LabeledInput label="E-posta" value={email} onChangeText={setEmail} placeholder="—" keyboardType="email-address" autoCapitalize="none" />
      <LabeledInput label="Vergi no" value={taxId} onChangeText={setTaxId} placeholder="—" />
      {canFin ? (
        <>
          <LabeledInput
            label="Risk (borç) limiti (₺)"
            value={riskLimitAmount}
            onChangeText={setRiskLimitAmount}
            placeholder="Limitsiz"
            keyboardType="decimal-pad"
          />
          <EnumPicker
            label="Limit aşılırsa"
            value={riskLimitAction}
            options={{ warn: 'Sadece uyar', block: 'İşlemi engelle' }}
            onChange={(v) => setRiskLimitAction(v as 'warn' | 'block')}
          />
        </>
      ) : null}
      <LabeledInput label="Not" value={notes} onChangeText={setNotes} placeholder="—" multiline />
    </FormSheet>
  );
}

function MovementFormSheet({
  visible,
  onClose,
  onSaved,
  token,
  tenantId,
  contactId,
}: {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
  token: string | null;
  tenantId: number | null;
  contactId: number;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [entryType, setEntryType] = useState('collection');
  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setEntryType('collection');
    setDate(today);
    setAmount('');
    setDescription('');
    setSaving(false);
  }, [visible, today]);

  const submit = useCallback(async () => {
    if (!token || !tenantId) return;
    const num = parseFloat(amount.replace(',', '.'));
    if (!date || !amount || Number.isNaN(num)) {
      Alert.alert('Eksik bilgi', 'Tarih ve tutar zorunludur.');
      return;
    }
    setSaving(true);
    try {
      await createContactMovement(token, tenantId, contactId, {
        occurred_at: date,
        entry_type: entryType,
        amount: num,
        description: description.trim() || null,
      });
      onSaved();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Eklenemedi.');
    } finally {
      setSaving(false);
    }
  }, [token, tenantId, contactId, entryType, date, amount, description, onSaved]);

  return (
    <FormSheet visible={visible} title="Hareket ekle" onClose={onClose} onSave={submit} saving={saving}>
      <EnumPicker label="Tür" value={entryType} options={ENTRY_TYPE_LABELS} onChange={setEntryType} />
      <LabeledInput label="Tarih (YYYY-AA-GG) *" value={date} onChangeText={setDate} placeholder={today} />
      <LabeledInput
        label="Tutar (₺) * — cari alacaklanıyorsa (+), borçlanıyorsa (−) girin"
        value={amount}
        onChangeText={setAmount}
        placeholder="0"
        keyboardType="numbers-and-punctuation"
      />
      <LabeledInput label="Açıklama" value={description} onChangeText={setDescription} placeholder="—" multiline />
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  loader: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  muted: { ...typography.body, color: palette.textMuted },
  heroHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  name: { ...typography.title, color: palette.textStrong },
  sub: { ...typography.caption, color: palette.textMuted, marginTop: 4, fontWeight: '500' },
  fieldLabel: { ...typography.caption, color: palette.textMuted, textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: '600' },
  balance: { ...typography.moneyLarge, marginTop: 4 },
  toolbar: { flexDirection: 'row', gap: spacing.sm },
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
