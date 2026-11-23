import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { LEGAL_LINKS, legalUrl } from '../accountApi';
import { palette, spacing } from '../theme';

type Props = {
  /** Satır içi (giriş ekranı altbilgisi) veya liste (Hesap ekranı) görünümü. */
  variant?: 'inline' | 'list';
};

async function open(path: string): Promise<void> {
  try {
    await Linking.openURL(legalUrl(path));
  } catch {
    /* Tarayıcı açılamazsa sessiz geç; bağlantı yine de web panelinde erişilebilir. */
  }
}

/** Gizlilik / KVKK / Kullanım Koşulları bağlantıları (web: /gizlilik /kvkk /kullanim-kosullari). */
export function LegalLinks({ variant = 'inline' }: Props) {
  return (
    <View style={variant === 'inline' ? styles.inline : styles.list}>
      {LEGAL_LINKS.map((l) => (
        <Pressable
          key={l.key}
          onPress={() => void open(l.path)}
          accessibilityRole="link"
          accessibilityLabel={l.label}
          hitSlop={8}
        >
          <Text style={variant === 'inline' ? styles.inlineText : styles.listText}>{l.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  inline: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.md, marginTop: spacing.xl },
  inlineText: { color: 'rgba(255,255,255,0.75)', fontSize: 12, fontWeight: '600', textDecorationLine: 'underline' },
  list: { gap: spacing.md },
  listText: { color: palette.brandGlow, fontSize: 14, fontWeight: '600' },
});
