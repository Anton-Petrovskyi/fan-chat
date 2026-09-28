import type { ReactNode } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { makeStyles } from '@/shared/theme'

type ScreenEdge = 'top' | 'bottom'

export type ScreenProps = {
  children: ReactNode
  /** Which vertical safe-area insets this screen pads itself. Sheets usually need only `bottom`. */
  edges?: readonly ScreenEdge[]
  style?: StyleProp<ViewStyle>
}

const ALL_EDGES: readonly ScreenEdge[] = ['top', 'bottom']

/** Full-screen container on the app background, padded by the safe-area insets it is asked for. */
export function Screen({ children, edges = ALL_EDGES, style }: ScreenProps) {
  const insets = useSafeAreaInsets()
  const styles = useStyles()
  const insetPadding = {
    paddingTop: edges.includes('top') ? insets.top : 0,
    paddingBottom: edges.includes('bottom') ? insets.bottom : 0,
    paddingLeft: insets.left,
    paddingRight: insets.right,
  }
  return <View style={[styles.root, insetPadding, style]}>{children}</View>
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.bg },
}))
