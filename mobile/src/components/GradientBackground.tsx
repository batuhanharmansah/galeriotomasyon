import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { gradients } from '../theme';

type Props = {
  children: ReactNode;
  variant?: keyof typeof gradients;
};

/**
 * Tüm ekranlarda temel olarak kullanılan koyu canlı gradient arka plan.
 * Orb/gradient ışık efektleri ekstra derinlik verir.
 */
export function GradientBackground({ children, variant = 'appBg' }: Props) {
  const colors = gradients[variant];
  return (
    <LinearGradient colors={colors as unknown as [string, string, ...string[]]} style={StyleSheet.absoluteFill}>
      <View style={styles.orb1} pointerEvents="none" />
      <View style={styles.orb2} pointerEvents="none" />
      {children}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  orb1: {
    position: 'absolute',
    top: -120,
    right: -80,
    width: 320,
    height: 320,
    borderRadius: 320,
    backgroundColor: 'rgba(139,92,246,0.22)',
  },
  orb2: {
    position: 'absolute',
    bottom: -140,
    left: -100,
    width: 360,
    height: 360,
    borderRadius: 360,
    backgroundColor: 'rgba(59,130,246,0.18)',
  },
});
