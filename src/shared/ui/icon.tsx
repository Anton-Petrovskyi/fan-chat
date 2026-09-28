import type { IconProps as IconsaxProps } from 'iconsax-react-nativejs'
import { StyleSheet } from 'react-native'
import Svg, { Path } from 'react-native-svg'

import AddCircle from 'iconsax-react-nativejs/dist/esm/AddCircle'
import ArrowLeft from 'iconsax-react-nativejs/dist/esm/ArrowLeft'
import Clock from 'iconsax-react-nativejs/dist/esm/Clock'
import CloseCircle from 'iconsax-react-nativejs/dist/esm/CloseCircle'
import CloudCross from 'iconsax-react-nativejs/dist/esm/CloudCross'
import Crown from 'iconsax-react-nativejs/dist/esm/Crown'
import Danger from 'iconsax-react-nativejs/dist/esm/Danger'
import Edit2 from 'iconsax-react-nativejs/dist/esm/Edit2'
import Gift from 'iconsax-react-nativejs/dist/esm/Gift'
import InfoCircle from 'iconsax-react-nativejs/dist/esm/InfoCircle'
import Lock from 'iconsax-react-nativejs/dist/esm/Lock'
import More from 'iconsax-react-nativejs/dist/esm/More'
import Refresh2 from 'iconsax-react-nativejs/dist/esm/Refresh2'
import Send from 'iconsax-react-nativejs/dist/esm/Send'
import Setting2 from 'iconsax-react-nativejs/dist/esm/Setting2'
import Star1 from 'iconsax-react-nativejs/dist/esm/Star1'
import TickCircle from 'iconsax-react-nativejs/dist/esm/TickCircle'
import Trash from 'iconsax-react-nativejs/dist/esm/Trash'
import Wifi from 'iconsax-react-nativejs/dist/esm/Wifi'

import { useTheme } from '@/shared/theme'

/** Iconsax names from .local/figma/README.md, plus the ones our own states need. */
const ICONS = {
  'add-circle': AddCircle,
  'arrow-left': ArrowLeft,
  clock: Clock,
  'close-circle': CloseCircle,
  'cloud-cross': CloudCross,
  crown: Crown,
  danger: Danger,
  edit: Edit2,
  gift: Gift,
  'info-circle': InfoCircle,
  lock: Lock,
  'more-vertical': More,
  refresh: Refresh2,
  // The design's plane points right (Iconsax "send"); "send-2" is the diagonal one.
  send: Send,
  setting: Setting2,
  star: Star1,
  'tick-circle': TickCircle,
  trash: Trash,
  wifi: Wifi,
} as const

export type IconName = keyof typeof ICONS
export type IconVariant = NonNullable<IconsaxProps['variant']>

export type IconProps = {
  name: IconName
  /** Points; use `theme.sizes.icon`. Defaults to 16. */
  size?: number
  /** A `theme.colors` value. Defaults to `foreground`. */
  color?: string
  variant?: IconVariant
}

/** The only file that imports iconsax. Decorative: the parent control carries the label. */
export function Icon({ name, size, color, variant = 'Linear' }: IconProps) {
  const theme = useTheme()
  const Glyph = name === 'star' && variant === 'Bold' ? SolidStar : ICONS[name]
  return (
    <Glyph
      size={size ?? theme.sizes.icon.sm}
      color={color ?? theme.colors.foreground}
      variant={variant}
      // The design's vertical dots are Iconsax "More" turned 90°.
      style={name === 'more-vertical' ? styles.quarterTurn : undefined}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  )
}

type GlyphProps = Pick<
  IconsaxProps,
  'size' | 'color' | 'variant' | 'style' | 'accessibilityElementsHidden' | 'importantForAccessibility'
>

/**
 * The design's solid star. Iconsax's Bold "star-1" has a diagonal cut through it, so this fills the
 * Linear "star-1" outline instead (same geometry, 24pt grid).
 */
function SolidStar({
  size,
  color,
  style,
  accessibilityElementsHidden,
  importantForAccessibility,
}: GlyphProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      style={style}
      accessibilityElementsHidden={accessibilityElementsHidden}
      importantForAccessibility={importantForAccessibility}>
      <Path d={STAR_OUTLINE} fill={color} />
    </Svg>
  )
}

const STAR_OUTLINE =
  'm13.73 3.51 1.76 3.52c.24.49.88.96 1.42 1.05l3.19.53c2.04.34 2.52 1.82 1.05 3.28l-2.48 2.48c-.42.42-.65 1.23-.52 1.81l.71 3.07c.56 2.43-.73 3.37-2.88 2.1l-2.99-1.77c-.54-.32-1.43-.32-1.98 0l-2.99 1.77c-2.14 1.27-3.44.32-2.88-2.1l.71-3.07c.13-.58-.1-1.39-.52-1.81l-2.48-2.48c-1.46-1.46-.99-2.94 1.05-3.28l3.19-.53c.53-.09 1.17-.56 1.41-1.05l1.76-3.52c.96-1.91 2.52-1.91 3.47 0Z'

const styles = StyleSheet.create({
  quarterTurn: { transform: [{ rotate: '90deg' }] },
})
