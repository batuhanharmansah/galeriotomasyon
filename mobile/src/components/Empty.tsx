import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { palette, spacing, typography } from '../theme';

type Props = {
  title?: string;
  hint?: string;
  iconName?: keyof typeof Ionicons.glyphMap;
};

export function Empty({ title = 'Kayıt yok', hint, iconName = 'cube-outline' }: Props) {
  return (
    <View style={styles.wrap}>
      <Ionicons name={iconName} size={36} color={palette.textSubtle} />
      <Text style={styles.title}>{title}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingVertical: spacing.xxxl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  title: { ...typography.subtitle, color: palette.text, marginTop: spacing.sm },
  hint: { ...typography.caption, color: palette.textMuted, textAlign: 'center', fontWeight: '500' },
});
