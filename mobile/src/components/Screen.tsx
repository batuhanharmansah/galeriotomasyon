import { useCallback, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GradientBackground } from './GradientBackground';
import { RetryContext } from './RetryContext';
import { palette, spacing } from '../theme';

type Props = {
  children: ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  contentStyle?: ViewStyle;
  padding?: boolean;
  keyboard?: boolean;
  /** Sayfalı listeler için: içeriğin sonuna `onEndReachedThreshold` kadar yaklaşılınca tetiklenir. */
  onEndReached?: () => void;
  /** Kalan kaydırma mesafesi / görünür yükseklik oranı (FlatList ile aynı anlam; varsayılan 0.5). */
  onEndReachedThreshold?: number;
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
  onEndReached,
  onEndReachedThreshold = 0.5,
}: Props) {
  const insets = useSafeAreaInsets();

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!onEndReached) return;
      const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
      const distanceFromEnd = contentSize.height - (contentOffset.y + layoutMeasurement.height);
      if (distanceFromEnd <= layoutMeasurement.height * onEndReachedThreshold) {
        onEndReached();
      }
    },
    [onEndReached, onEndReachedThreshold],
  );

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
      onScroll={onEndReached ? handleScroll : undefined}
      scrollEventThrottle={onEndReached ? 200 : undefined}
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
    <RetryContext.Provider value={onRefresh ?? null}>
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
    </RetryContext.Provider>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1 },
  contentPad: { paddingHorizontal: spacing.lg, gap: spacing.md },
});
