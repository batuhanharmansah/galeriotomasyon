import { Component, type ErrorInfo, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { captureError } from '../observability/sentry';
import { palette, radius, spacing, typography } from '../theme';
import { PrimaryButton } from './PrimaryButton';

type Props = { children: ReactNode };
type State = { error: Error | null };

/**
 * Global hata sınırı: render sırasında yakalanmamış hata olursa beyaz/çöken ekran yerine
 * Türkçe bir geri dönüş ekranı gösterir ve hatayı Sentry'ye (varsa) iletir.
 * Teknik ayrıntı yalnızca geliştirmede gösterilir.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    captureError(error, { componentStack: info.componentStack });
  }

  private reset = (): void => {
    this.setState({ error: null });
  };

  render(): ReactNode {
    if (!this.state.error) return this.props.children;

    return (
      <View style={styles.root} accessibilityRole="alert">
        <View style={styles.iconWrap}>
          <Ionicons name="warning" size={34} color={palette.warning} />
        </View>
        <Text style={styles.title}>Bir şeyler ters gitti</Text>
        <Text style={styles.body}>
          Beklenmeyen bir hata oluştu. Verileriniz güvende. Uygulamayı yeniden başlatmayı deneyin; sorun
          sürerse lütfen destek ekibimize bildirin.
        </Text>
        {__DEV__ ? <Text style={styles.debug}>{String(this.state.error?.message)}</Text> : null}
        <View style={styles.actions}>
          <PrimaryButton title="Tekrar dene" onPress={this.reset} />
        </View>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.bgDeep,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    gap: spacing.md,
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: radius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(245,158,11,0.16)',
    marginBottom: spacing.sm,
  },
  title: { ...typography.title, color: palette.textStrong, textAlign: 'center' },
  body: { ...typography.body, color: palette.textMuted, textAlign: 'center', lineHeight: 22, maxWidth: 340 },
  debug: { ...typography.caption, color: palette.danger, textAlign: 'center' },
  actions: { alignSelf: 'stretch', marginTop: spacing.lg },
});
