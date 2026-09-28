import { View } from 'react-native'

import type { MessageQuota } from '@/entities/message'
import { MAX_MESSAGE_LENGTH } from '@/shared/config'
import { makeStyles } from '@/shared/theme'
import { AppText } from '@/shared/ui'

export type ComposerFooterProps = {
  length: number
  /** `null` before the server has ever said: nothing is shown rather than a guess. */
  quota: MessageQuota | null
}

/** The design's footer: the character count on the left, the messages left on the right. */
export function ComposerFooter({ length, quota }: ComposerFooterProps) {
  const styles = useStyles()
  const allowance =
    quota === null ? null : quota.kind === 'unlimited' ? copy.unlimited : String(quota.remaining)
  return (
    <View style={styles.footer}>
      <AppText
        variant="caption"
        tone={length >= MAX_MESSAGE_LENGTH ? 'warning' : 'muted'}
        accessibilityLabel={`${length} ${copy.of} ${MAX_MESSAGE_LENGTH} ${copy.characters}`}>
        {`${length}/${MAX_MESSAGE_LENGTH}`}
      </AppText>
      {allowance === null ? null : (
        <AppText variant="caption" tone="muted" style={styles.allowance}>
          {`${copy.available} `}
          <AppText variant="caption" tone="accent">
            {allowance}
          </AppText>
        </AppText>
      )}
    </View>
  )
}

const useStyles = makeStyles((t) => ({
  footer: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  allowance: { flex: 1, textAlign: 'right' },
}))

const copy = {
  of: 'of',
  characters: 'characters',
  available: 'Available messages:',
  unlimited: 'Unlimited',
} as const
