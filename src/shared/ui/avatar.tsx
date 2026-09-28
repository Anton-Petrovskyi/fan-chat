import type { ComponentProps } from 'react'
import { View } from 'react-native'

import { Image } from 'expo-image'

import { getInitials } from '@/shared/lib'
import { makeStyles } from '@/shared/theme'

import { AppText } from './app-text'

type ImageSource = ComponentProps<typeof Image>['source']

export type AvatarProps = {
  name: string
  /** A bundled asset (`require(...)`) or a remote uri. Without it, initials are shown. */
  source?: ImageSource
}

/**
 * 32pt round photo on a muted circle, or initials when there is no photo. Hidden from VoiceOver:
 * the name is always shown or announced next to it.
 */
export function Avatar({ name, source }: AvatarProps) {
  const styles = useStyles()
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.circle, !source && styles.initials]}>
      {source ? (
        <Image source={source} recyclingKey={name} contentFit="cover" style={styles.image} />
      ) : (
        <AppText variant="label" tone="accentStrong">
          {getInitials(name)}
        </AppText>
      )}
    </View>
  )
}

const useStyles = makeStyles((t) => ({
  circle: {
    width: t.sizes.avatar,
    height: t.sizes.avatar,
    borderRadius: t.radius.pill,
    overflow: 'hidden',
    backgroundColor: t.colors.surfaceMuted,
  },
  initials: { alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.accentSoft },
  image: { width: '100%', height: '100%' },
}))
