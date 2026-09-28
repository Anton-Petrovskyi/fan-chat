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
    void tryCatch(() => Haptics.notificationAsync(NOTIFICATION_TYPES[kind])).then(([error]) => {
      if (error) logger.debug('Haptic feedback was not played', error)
    })
  },
}
