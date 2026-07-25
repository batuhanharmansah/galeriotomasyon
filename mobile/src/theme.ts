/**
 * Uygulama tema sabitleri. Koyu ve canlı gradient üzerine kurulu tasarım dili.
 * Tüm ekranlar bu paleti kullanır — yeni bir renk uydurmak yerine token ekleyin.
 */

export const palette = {
  bgDeep: '#0b1020',
  bgMid: '#121a33',
  bgSoft: '#1a2446',
  surface: 'rgba(255, 255, 255, 0.06)',
  surfaceStrong: 'rgba(255, 255, 255, 0.10)',
  surfaceBorder: 'rgba(255, 255, 255, 0.10)',
  surfaceBorderStrong: 'rgba(255, 255, 255, 0.18)',

  text: '#f1f5ff',
  textMuted: '#8ea0cf',
  textSubtle: '#6c7aa3',
  textStrong: '#ffffff',

  brand: '#6366f1',
  brandStrong: '#8b5cf6',
  brandGlow: '#a78bfa',

  success: '#22d3a5',
  warning: '#f59e0b',
  danger: '#f87171',
  info: '#38bdf8',

  badgeCustomerBg: 'rgba(56, 189, 248, 0.18)',
  badgeCustomerFg: '#7dd3fc',
  badgeSupplierBg: 'rgba(251, 191, 36, 0.18)',
  badgeSupplierFg: '#fcd34d',
  badgeSoldBg: 'rgba(34, 211, 165, 0.18)',
  badgeSoldFg: '#34d399',
  badgeStockBg: 'rgba(96, 165, 250, 0.18)',
  badgeStockFg: '#93c5fd',
};

export const gradients = {
  appBg: ['#060b1f', '#0f1733', '#1f1748'] as const,
  authHero: ['#1e1b4b', '#4c1d95', '#6d28d9'] as const,
  card: ['rgba(99,102,241,0.12)', 'rgba(139,92,246,0.06)'] as const,
  kpiPrimary: ['#4f46e5', '#7c3aed'] as const,
  kpiSuccess: ['#047857', '#10b981'] as const,
  kpiDanger: ['#991b1b', '#ef4444'] as const,
  kpiInfo: ['#0369a1', '#06b6d4'] as const,
  button: ['#6366f1', '#8b5cf6'] as const,
  buttonDanger: ['#dc2626', '#ef4444'] as const,
};

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  pill: 999,
};

export const typography = {
  display: { fontSize: 32, fontWeight: '800' as const, letterSpacing: -0.5 },
  title: { fontSize: 22, fontWeight: '700' as const, letterSpacing: -0.2 },
  heading: { fontSize: 18, fontWeight: '700' as const },
  subtitle: { fontSize: 15, fontWeight: '600' as const },
  body: { fontSize: 15, fontWeight: '500' as const },
  bodyStrong: { fontSize: 15, fontWeight: '700' as const },
  caption: { fontSize: 12, fontWeight: '500' as const, letterSpacing: 0.3 },
  overline: { fontSize: 11, fontWeight: '700' as const, letterSpacing: 1.1, textTransform: 'uppercase' as const },
  money: { fontSize: 20, fontWeight: '800' as const },
  moneyLarge: { fontSize: 28, fontWeight: '800' as const, letterSpacing: -0.4 },
};

export const shadow = {
  soft: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 6,
  },
  glow: {
    shadowColor: palette.brandStrong,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
    elevation: 10,
  },
};

export const theme = {
  palette,
  gradients,
  spacing,
  radius,
  typography,
  shadow,
};

export type AppTheme = typeof theme;
