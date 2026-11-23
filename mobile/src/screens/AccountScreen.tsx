import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Screen } from '../components/Screen';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { PrimaryButton } from '../components/PrimaryButton';
import { ErrorBanner } from '../components/ErrorBanner';
import { FormSheet } from '../components/FormSheet';
import { LegalLinks } from '../components/LegalLinks';
import { useAuth } from '../auth/AuthContext';
import { useResource } from '../hooks/useResource';
import { changeMyPassword, exportMyData, fetchOwnedTenantsToDelete } from '../accountApi';
import { palette, radius, spacing, typography } from '../theme';

/**
 * Hesap & gizlilik: yasal metinler, KVKK kişisel veri dışa aktarma ve (mağaza zorunluluğu olan) hesap silme.
 */
export function AccountScreen() {
  const { user, token, deleteAccount } = useAuth();
  const owned = useResource((t) => fetchOwnedTenantsToDelete(t));
  const ownedTenants = owned.data?.owned_tenants_to_delete ?? [];

  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmTenants, setConfirmTenants] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const mustConfirmTenants = ownedTenants.length > 0;

  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [newPw2, setNewPw2] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwOk, setPwOk] = useState<string | null>(null);

  const submitPassword = async () => {
    if (!token) return;
    setPwError(null);
    setPwOk(null);
    if (!curPw || !newPw) {
      setPwError('Mevcut ve yeni şifreyi girin.');
      return;
    }
    if (newPw !== newPw2) {
      setPwError('Yeni şifre ile tekrarı eşleşmiyor.');
      return;
    }
    setPwBusy(true);
    try {
      await changeMyPassword(token, { current_password: curPw, password: newPw, password_confirmation: newPw2 });
      setCurPw('');
      setNewPw('');
      setNewPw2('');
      setPwOk('Şifreniz güncellendi.');
    } catch (e) {
      setPwError(e instanceof Error ? e.message : 'Şifre güncellenemedi.');
    } finally {
      setPwBusy(false);
    }
  };

  const doExport = async () => {
    if (!token) return;
    setExporting(true);
    setExportError(null);
    try {
      const data = await exportMyData(token);
      const file = new File(Paths.cache, 'kisisel-verilerim.json');
      if (file.exists) file.delete();
      file.create();
      file.write(JSON.stringify(data, null, 2));
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Kişisel verilerim' });
      } else {
        Alert.alert('Hazır', 'Bu cihazda paylaşım desteklenmiyor. Verilerinizi web panelinden indirebilirsiniz.');
      }
    } catch (e) {
      setExportError(e instanceof Error ? e.message : 'Veriler dışa aktarılamadı.');
    } finally {
      setExporting(false);
    }
  };

  const openDelete = () => {
    setPassword('');
    setConfirmTenants(false);
    setDeleteError(null);
    setSheetOpen(true);
  };

  const submitDelete = async () => {
    if (!password) {
      setDeleteError('Onay için şifrenizi girin.');
      return;
    }
    if (mustConfirmTenants && !confirmTenants) {
      setDeleteError('Galeri verilerinin silineceğini onaylamanız gerekiyor.');
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteAccount(password, confirmTenants);
      // Başarılıysa AuthContext oturumu temizler ve giriş ekranına döner.
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : 'Hesap silinemedi.');
      setDeleting(false);
    }
  };

  return (
    <Screen refreshing={owned.refreshing} onRefresh={owned.reload}>
      <Header title="Hesap & gizlilik" subtitle={user?.email ?? ''} />
      <ErrorBanner message={owned.error} />

      <Card>
        <Text style={styles.sectionTitle}>Yasal metinler</Text>
        <LegalLinks variant="list" />
        <Text style={styles.note}>Metinler taslaktır; yayın öncesi hukuki incelemeden geçirilmelidir.</Text>
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Şifre değiştir</Text>
        <TextInput
          style={styles.input}
          placeholder="Mevcut şifre"
          placeholderTextColor={palette.textSubtle}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          value={curPw}
          onChangeText={setCurPw}
          accessibilityLabel="Mevcut şifre"
        />
        <TextInput
          style={styles.input}
          placeholder="Yeni şifre (en az 8 karakter)"
          placeholderTextColor={palette.textSubtle}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          value={newPw}
          onChangeText={setNewPw}
          accessibilityLabel="Yeni şifre"
        />
        <TextInput
          style={styles.input}
          placeholder="Yeni şifre (tekrar)"
          placeholderTextColor={palette.textSubtle}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          value={newPw2}
          onChangeText={setNewPw2}
          accessibilityLabel="Yeni şifre tekrar"
        />
        <ErrorBanner message={pwError} />
        {pwOk ? <Text style={styles.okText}>{pwOk}</Text> : null}
        <PrimaryButton title="Şifreyi güncelle" variant="ghost" onPress={submitPassword} busy={pwBusy} />
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Verilerim (KVKK)</Text>
        <Text style={styles.body}>
          Hesabınıza ait kişisel verileri (profil, üyelikler, bildirim cihazları, işlem geçmişi) JSON dosyası olarak indirebilirsiniz.
        </Text>
        <ErrorBanner message={exportError} onRetry={() => void doExport()} />
        <PrimaryButton title="Verilerimi indir" variant="ghost" onPress={doExport} busy={exporting} />
      </Card>

      <Card style={styles.dangerCard}>
        <Text style={[styles.sectionTitle, { color: palette.danger }]}>Hesabımı sil</Text>
        <Text style={styles.body}>
          Hesabınız ve kişisel verileriniz kalıcı olarak silinir. Bu işlem geri alınamaz.
        </Text>
        {mustConfirmTenants ? (
          <View style={styles.warn}>
            <Text style={styles.warnTitle}>Galeri sahibisiniz</Text>
            <Text style={styles.warnText}>
              Aşağıdaki galerilerin tek sahibisiniz. Hesabı silerseniz bu galerilerin TÜM verileri (araçlar, cariler, kasa,
              belgeler ve ekip hesapları) kalıcı olarak silinir:
            </Text>
            {ownedTenants.map((t) => (
              <Text key={t.id} style={styles.warnItem}>
                • {t.name}
              </Text>
            ))}
          </View>
        ) : null}
        <PrimaryButton title="Hesabımı sil" variant="danger" onPress={openDelete} />
      </Card>

      <FormSheet
        visible={sheetOpen}
        title="Hesabı kalıcı olarak sil"
        onClose={() => (deleting ? undefined : setSheetOpen(false))}
        onSave={submitDelete}
        saving={deleting}
        saveLabel="Kalıcı olarak sil"
      >
        <Text style={styles.body}>Devam etmek için şifrenizi girin.</Text>
        <TextInput
          style={styles.input}
          placeholder="Şifre"
          placeholderTextColor={palette.textSubtle}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          value={password}
          onChangeText={setPassword}
          accessibilityLabel="Şifre"
        />
        {mustConfirmTenants ? (
          <Pressable style={styles.switchRow} onPress={() => setConfirmTenants((v) => !v)} accessibilityRole="switch">
            <Switch value={confirmTenants} onValueChange={setConfirmTenants} />
            <Text style={styles.switchText}>
              {ownedTenants.map((t) => t.name).join(', ')} galerilerinin tüm verilerinin kalıcı silineceğini anlıyorum.
            </Text>
          </Pressable>
        ) : null}
        <ErrorBanner message={deleteError} />
      </FormSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { ...typography.heading, color: palette.textStrong, marginBottom: spacing.sm },
  body: { ...typography.body, color: palette.textMuted, lineHeight: 22, marginBottom: spacing.md },
  okText: { ...typography.bodyStrong, color: palette.success, marginBottom: spacing.md },
  note: { ...typography.caption, color: palette.textSubtle, marginTop: spacing.md },
  dangerCard: { borderColor: 'rgba(248,113,113,0.35)' },
  warn: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.4)',
    backgroundColor: 'rgba(245,158,11,0.12)',
    marginBottom: spacing.md,
    gap: 4,
  },
  warnTitle: { ...typography.subtitle, color: palette.warning },
  warnText: { ...typography.caption, color: palette.text, lineHeight: 18 },
  warnItem: { ...typography.bodyStrong, color: palette.textStrong },
  input: {
    borderWidth: 1,
    borderColor: palette.surfaceBorderStrong,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    color: palette.textStrong,
    backgroundColor: palette.surface,
    marginBottom: spacing.md,
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md },
  switchText: { ...typography.caption, color: palette.text, flex: 1, lineHeight: 18 },
});
