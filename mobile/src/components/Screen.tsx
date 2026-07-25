import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GradientBackground } from './GradientBackground';
import { palette, spacing } from '../theme';

type Props = {
  children: ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  contentStyle?: ViewStyle;
  padding?: boolean;
  keyboard?: boolean;
};

/**
 * Tüm uygulama ekranları için ortak kabuğu sağlar: gradient arkaplan,
 * safe-area insets, opsiyonel scroll + pull-to-refresh, klavye avoid.
 */
export function Screen({
  children,
  scroll = true,
  refreshing,
  onRefresh,
  contentStyle,
  padding = true,
  keyboard = false,
}: Props) {
  const insets = useSafeAreaInsets();

  const inner = scroll ? (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[
        styles.content,
        padding && styles.contentPad,
        { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.huge },
        contentStyle,
      ]}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={Boolean(refreshing)}
            onRefresh={onRefresh}
            tintColor={palette.brandGlow}
            colors={[palette.brandGlow]}
            progressBackgroundColor={palette.bgSoft}
          />
        ) : undefined
      }
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View
      style={[
        styles.flex,
        padding && styles.contentPad,
        { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.md },
        contentStyle,
      ]}
    >
      {children}
    </View>
  );

  return (
    <GradientBackground>
      <StatusBar style="light" />
      {keyboard ? (
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {inner}
        </KeyboardAvoidingView>
      ) : (
        inner
      )}
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1 },
  contentPad: { paddingHorizontal: spacing.lg, gap: spacing.md },
});
