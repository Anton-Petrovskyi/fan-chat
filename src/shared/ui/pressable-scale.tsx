import {
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'

import { useReducedMotion } from '@/shared/hooks'
import { useTheme } from '@/shared/theme'

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

export type PressableScaleProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>
}

/**
 * Pressable that shrinks slightly while pressed. With reduced motion it dims instead, without
 * animating. Callers still pass `accessibilityRole` and `accessibilityLabel`.
 */
export function PressableScale({ style, onPressIn, onPressOut, ...rest }: PressableScaleProps) {
  const { motion } = useTheme()
  const reducedMotion = useReducedMotion()
  const pressed = useSharedValue(0)
  const { pressedScale, pressedOpacity, spring } = motion

  const animatedStyle = useAnimatedStyle(() =>
    reducedMotion
      ? { opacity: 1 - pressed.get() * (1 - pressedOpacity) }
      : { transform: [{ scale: 1 - pressed.get() * (1 - pressedScale) }] }
  )

  const handlePressIn = (event: GestureResponderEvent) => {
    pressed.set(reducedMotion ? 1 : withSpring(1, spring))
    onPressIn?.(event)
  }

  const handlePressOut = (event: GestureResponderEvent) => {
    pressed.set(reducedMotion ? 0 : withSpring(0, spring))
    onPressOut?.(event)
  }

  return (
    <AnimatedPressable
      {...rest}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[style, animatedStyle]}
    />
  )
}
