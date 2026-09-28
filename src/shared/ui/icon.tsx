import type { IconProps as IconsaxProps } from 'iconsax-react-nativejs'
import { StyleSheet } from 'react-native'

import AddCircle from 'iconsax-react-nativejs/dist/esm/AddCircle'
import ArrowLeft from 'iconsax-react-nativejs/dist/esm/ArrowLeft'
import Clock from 'iconsax-react-nativejs/dist/esm/Clock'
import CloseCircle from 'iconsax-react-nativejs/dist/esm/CloseCircle'
import Crown from 'iconsax-react-nativejs/dist/esm/Crown'
import Danger from 'iconsax-react-nativejs/dist/esm/Danger'
import Edit2 from 'iconsax-react-nativejs/dist/esm/Edit2'
import Gift from 'iconsax-react-nativejs/dist/esm/Gift'
import InfoCircle from 'iconsax-react-nativejs/dist/esm/InfoCircle'
import Lock from 'iconsax-react-nativejs/dist/esm/Lock'
import More from 'iconsax-react-nativejs/dist/esm/More'
import Refresh2 from 'iconsax-react-nativejs/dist/esm/Refresh2'
import Send2 from 'iconsax-react-nativejs/dist/esm/Send2'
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
  crown: Crown,
  danger: Danger,
  edit: Edit2,
  gift: Gift,
  'info-circle': InfoCircle,
  lock: Lock,
  'more-vertical': More,
  refresh: Refresh2,
  send: Send2,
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
  const Glyph = ICONS[name]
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

const styles = StyleSheet.create({
  quarterTurn: { transform: [{ rotate: '90deg' }] },
})
