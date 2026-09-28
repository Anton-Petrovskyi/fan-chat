import type { PurchaseButtonKind } from '@/features/paywall/lib/purchase-status'
import { Button, type IconName } from '@/shared/ui'

export type PurchaseButtonProps = {
  kind: PurchaseButtonKind
  /** "$9.99/month"; null until the store has answered, which keeps Subscribe disabled. */
  price: string | null
  onPress: () => void
}

/** Busy states show a spinner and cannot be pressed: one purchase flow at a time. */
const LOOK = {
  subscribe: { icon: 'crown', busy: false, pressable: true },
  purchasing: { icon: undefined, busy: true, pressable: false },
  confirming: { icon: undefined, busy: true, pressable: false },
  'try-again': { icon: 'refresh', busy: false, pressable: true },
  restoring: { icon: undefined, busy: true, pressable: false },
  active: { icon: 'tick-circle', busy: false, pressable: false },
} as const satisfies Record<
  PurchaseButtonKind,
  { icon: IconName | undefined; busy: boolean; pressable: boolean }
>

/** The paywall's call to action. Its label is the purchase state, so the state is never only a color. */
export function PurchaseButton({ kind, price, onPress }: PurchaseButtonProps) {
  const { icon, busy, pressable } = LOOK[kind]
  const label = kind === 'subscribe' && price !== null ? copy.subscribeFor(price) : copy[kind]
  return (
    <Button
      size="large"
      label={label}
      icon={icon}
      busy={busy}
      disabled={!pressable || (kind === 'subscribe' && price === null)}
      accessibilityHint={copy.hint}
      onPress={onPress}
    />
  )
}

const copy = {
  subscribe: 'Subscribe',
  subscribeFor: (price: string) => `Subscribe · ${price}`,
  purchasing: 'Purchasing…',
  confirming: 'Paid · confirming access…',
  'try-again': 'Try again',
  restoring: 'Restoring…',
  active: 'Active · Unlimited messages',
  hint: 'Simulated billing. No real payment is made.',
} as const
