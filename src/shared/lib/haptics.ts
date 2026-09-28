import * as Haptics from 'expo-haptics'

import { logger } from './logger'
import { tryCatch } from './result'

/** Outcome haptics: something worked, needs attention, or failed. */
export type NotificationHaptic = 'success' | 'warning' | 'error'

const NOTIFICATION_TYPES = {
  success: Haptics.NotificationFeedbackType.Success,
  warning: Haptics.NotificationFeedbackType.Warning,
  error: Haptics.NotificationFeedbackType.Error,
} as const satisfies Record<NotificationHaptic, Haptics.NotificationFeedbackType>

/**
 * The only file that imports expo-haptics. Fire and forget: nothing waits for a vibration, and a
 * device that cannot play one (no Taptic Engine, Low Power Mode) simply stays still.
 */
export const haptics = {
  notify(kind: NotificationHaptic): void {
    play(() => Haptics.notificationAsync(NOTIFICATION_TYPES[kind]))
  },
  /** A light tap: a control did what was asked (a message was sent). */
  impact(): void {
    play(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light))
  },
}

function play(feedback: () => Promise<void>): void {
  void tryCatch(feedback).then(([error]) => {
    if (error) logger.debug('Haptic feedback was not played', error)
  })
}
