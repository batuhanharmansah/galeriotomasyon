import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { ListRow, listDivider } from '../components/ListRow';
import { Empty } from '../components/Empty';
import { ErrorBanner } from '../components/ErrorBanner';
import { FormSheet, HeaderActionButton, LabeledInput } from '../components/FormSheet';
import { useResource } from '../hooks/useResource';
import { useAuth } from '../auth/AuthContext';
import { createDigitalWallet, deleteDigitalWallet, listDigitalWallets, updateDigitalWallet, type DigitalWallet } from '../api';
import { palette, radius, spacing } from '../theme';

export function DigitalWalletsScreen() {
  const { token, tenantId, hasPermission } = useAuth();
  const canManage = hasPermission('treasury.manage');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<DigitalWallet | null>(null);
  const { data, loading, refreshing, error, reload } = useResource((t, tid) => listDigitalWallets(t, tid));
  const items = data?.data ?? [];

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <Header
        title="Dijital Cüzdan"
        subtitle={`${items.length} kayıt`}
        right={canManage ? <HeaderActionButton label="Ekle" onPress={() => { setEditing(null); setSheetOpen(true); }} /> : undefined}
      />
      <ErrorBanner message={error} />

      {loading && items.length === 0 ? (
        <View style={styles.loader}><ActivityIndicator color={palette.brandGlow} /></View>
      ) : items.length === 0 ? (
        <Card><Empty title="Cüzdan yok" hint="Müşterilerinizle paylaşabileceğiniz banka/IBAN bilgilerini burada saklayın." iconName="card-outline" /></Card>
      ) : (
        <Card padded={false}>
          {items.map((w, idx) => (
            <View key={w.id}>
              <ListRow
                onPress={canManage ? () => { setEditing(w); setSheetOpen(true); } : undefined}
                leading={<View style={styles.iconCircle}><Ionicons name="card-outline" size={20} color={palette.info} /></View>}
                title={w.title}
                subtitle={[w.bank_name, w.iban].filter(Boolean).join(' · ')}
              />
              {idx < items.length - 1 ? <View style={listDivider} /> : null}
            </View>
          ))}
        </Card>
      )}

      <WalletFormSheet
        visible={sheetOpen}
        wallet={editing}
        onClose={() => setSheetOpen(false)}
        onSaved={() => { setSheetOpen(false); void reload(); }}
        token={token}
        tenantId={tenantId}
      />
    </Screen>
  );
}

function WalletFormSheet({
  visible, wallet, onClose, onSaved, token, tenantId,
}: {
  visible: boolean; wallet: DigitalWallet | null; onClose: () => void; onSaved: () => void; token: string | null; tenantId: number | null;
}) {
  const [title, setTitle] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [iban, setIban] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setTitle(wallet?.title ?? '');
    setBankName(wallet?.bank_name ?? '');
    setAccountHolder(wallet?.account_holder ?? '');
    setIban(wallet?.iban ?? '');
    setDescription(wallet?.description ?? '');
    setSaving(false);
    setDeleting(false);
  }, [visible, wallet]);

  const submit = useCallback(async () => {
    if (!token || !tenantId) return;
    if (!title.trim()) {
      Alert.alert('Eksik bilgi', 'Başlık zorunludur.');
      return;
    }
    const body = { title: title.trim(), bank_name: bankName.trim() || null, account_holder: accountHolder.trim() || null, iban: iban.trim() || null, description: description.trim() || null };
    setSaving(true);
    try {
      if (wallet) await updateDigitalWallet(token, tenantId, wallet.id, body);
      else await createDigitalWallet(token, tenantId, body);
      onSaved();
    } catch (e) {
      Alert.alert('Hata', e instanceof Error ? e.message : 'Kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }, [token, tenantId, title, bankName, accountHolder, iban, description, wallet, onSaved]);

  const remove = useCallback(() => {
    if (!token || !tenantId || !wallet) return;
    Alert.alert('Sil', `"${wallet.title}" silinsin mi?`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: async () => {
        setDeleting(true);
        try {
          await deleteDigitalWallet(token, tenantId, wallet.id);
          onSaved();
        } catch (e) {
          Alert.alert('Hata', e instanceof Error ? e.message : 'Silinemedi.');
        } finally {
          setDeleting(false);
        }
      } },
    ]);
  }, [token, tenantId, wallet, onSaved]);

  return (
    <FormSheet
      visible={visible}
      title={wallet ? 'Cüzdanı düzenle' : 'Cüzdan ekle'}
      onClose={onClose}
      onSave={submit}
      saving={saving}
      onDelete={wallet ? remove : undefined}
      deleting={deleting}
      deleteLabel="Cüzdanı sil"
    >
      <LabeledInput label="Başlık *" value={title} onChangeText={setTitle} placeholder="Örn. Garanti BBVA Tahsilat" />
      <LabeledInput label="Banka" value={bankName} onChangeText={setBankName} placeholder="—" />
      <LabeledInput label="Hesap sahibi" value={accountHolder} onChangeText={setAccountHolder} placeholder="—" />
      <LabeledInput label="IBAN" value={iban} onChangeText={setIban} placeholder="TR00..." autoCapitalize="characters" />
      <LabeledInput label="Açıklama" value={description} onChangeText={setDescription} placeholder="Müşterileriniz bu notu görecek…" multiline />
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  loader: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  iconCircle: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: 'rgba(56,189,248,0.18)', alignItems: 'center', justifyContent: 'center' },
});
