// Values from Figma file UsMnAUJHvNskrUSSvdTXVQ, captured 2026-09-28
// Map and measurements: .local/figma/README.md. Entries marked "ours" are not in Figma.
import { StyleSheet, type ViewStyle } from 'react-native'

export const colors = {
  bg: '#ffffff',
  surface: '#ffffff',
  surfaceMuted: '#f5f5f5',
  bubbleOwn: 'rgba(88, 99, 222, 0.05)',
  bubbleCreator: '#f4f4f5',
  foreground: '#0a0a0a',
  text: '#18181b',
  textStrong: '#3f3f46',
  textSecondary: '#52525b',
  textMuted: '#71717a',
  placeholder: '#737373',
  textOnAccent: '#fafafa',
  accent: '#5863de',
  /** Ours: accent text on `accentSoft` that passes WCAG AA (Figma's pair is 4.2:1). */
  accentStrong: '#4048b8',
  accentSoft: '#eaebfb',
  /** Figma `custom/Secondary_500_BASE`: the gift button's icon and inner shadow. */
  accentSecondary: '#8258de',
  /** Ours: status colors for the states the design does not cover. */
  success: '#187a43',
  warning: '#9a5b00',
  warningSoft: '#fff4e0',
  danger: '#dc2626',
  /** Ours. */
  dangerSoft: '#fdecec',
  border: '#e4e4e7',
  inputBorder: '#e5e5e5',
  composerBackground: 'rgba(255, 255, 255, 0.94)',
} as const

/** Figma `spacing/*`: 2, 4, 6, 8, 10, 12, 16, and the 24pt gap between messages. */
export const spacing = {
  xxs: 2,
  xs: 4,
  xsPlus: 6,
  sm: 8,
  smPlus: 10,
  md: 12,
  lg: 16,
  xxl: 24,
} as const

/** Figma `border-radius/*`; `sheet` is the composer's top corners. */
export const radius = {
  xs: 2,
  sm: 6,
  md: 8,
  lg: 10,
  xl: 14,
  '2xl': 16,
  sheet: 28,
  '4xl': 32,
  pill: 9999,
} as const

/** Static Geist faces: on iOS a loaded font needs its own family name per weight. */
export const fontFamily = {
  regular: 'Geist_400Regular',
  medium: 'Geist_500Medium',
  semibold: 'Geist_600SemiBold',
} as const

/**
 * Figma `text/sm` 14/20 and `text/xs` 12/16. Its "leading-none" rows use the same line heights so
 * text enlarged by the user never clips.
 */
export const typography = {
  /** Ours: the paywall's title and price. Figma's chat screen has no text above 14. */
  headline: { fontFamily: fontFamily.semibold, fontSize: 20, lineHeight: 28 },
  title: { fontFamily: fontFamily.semibold, fontSize: 14, lineHeight: 20 },
  body: { fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 20 },
  bodyStrong: { fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fontFamily.medium, fontSize: 12, lineHeight: 16 },
  caption: { fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 16 },
} as const

type BoxShadow = NonNullable<ViewStyle['boxShadow']>

/** Figma `shadow/xs` and `inset-shadow/xs`, drawn with `boxShadow` (New Architecture). */
export const shadow = {
  xs: [{ offsetX: 0, offsetY: 1, blurRadius: 2, spreadDistance: 0, color: '#0000000d' }],
  insetXs: [{ offsetX: 0, offsetY: -2, blurRadius: 4, spreadDistance: 0, color: '#0000001a', inset: true }],
  /** Secondary button (gift): the same inner shadow in `accentSecondary`. */
  insetXsSecondary: [
    { offsetX: 0, offsetY: -2, blurRadius: 4, spreadDistance: 0, color: colors.accentSecondary, inset: true },
  ],
} as const satisfies Record<string, BoxShadow>

export const sizes = {
  touchTarget: 44,
  control: 36,
  headerRow: 40,
  avatar: 32,
  bubbleMaxWidth: 320,
  icon: { xs: 12, sm: 16, lg: 24 },
  /** Figma `border-width/border`. */
  border: 1,
  hairline: StyleSheet.hairlineWidth,
} as const

/** Ours. Durations and a damped spring shared by every animation. */
export const motion = {
  duration: { instant: 0, fast: 150, base: 220, slow: 320 },
  spring: { damping: 18, stiffness: 240, mass: 1 },
  pressedScale: 0.96,
  pressedOpacity: 0.6,
} as const

/** Grows a 36pt control to the 44pt minimum touch target (4pt each side). */
const controlSlop = (sizes.touchTarget - sizes.control) / 2

export const hitSlop = {
  control: { top: controlSlop, bottom: controlSlop, left: controlSlop, right: controlSlop },
} as const

export const theme = {
  colors,
  spacing,
  radius,
  fontFamily,
  typography,
  shadow,
  sizes,
  motion,
  hitSlop,
} as const

export type Theme = typeof theme
export type ColorToken = keyof typeof colors
export type TypographyVariant = keyof typeof typography
