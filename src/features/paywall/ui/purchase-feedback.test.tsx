import { AccessibilityInfo } from 'react-native'

import { act, render } from '@testing-library/react-native'

import { createEntitlementStore } from '@/entities/entitlement'
import type { EntitlementEvent } from '@/entities/entitlement'
import { PaywallContext } from '@/features/paywall/model/paywall-context'
import { PurchaseFlow } from '@/features/paywall/model/purchase-flow'
import { ALL_ACCESS_PRODUCT, createMockServices } from '@/mocks'
import { CounterIdGenerator, systemClock } from '@/shared/lib'
import { MemoryStorage } from '@/shared/storage'

import { PurchaseFeedback } from './purchase-feedback'

async function setup() {
  const storage = new MemoryStorage()
  const { purchaseStore, billingBackend } = createMockServices({
    storage,
    clock: systemClock,
    ids: new CounterIdGenerator('tx'),
  })
  const entitlement = createEntitlementStore({ storage })
  const purchaseFlow = new PurchaseFlow({ purchaseStore, billingBackend, entitlement })
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility')
  await render(
    <PaywallContext value={{ entitlement, purchaseFlow }}>
      <PurchaseFeedback />
    </PaywallContext>
  )
  const apply = (...events: EntitlementEvent[]) =>
    act(async () => {
      for (const event of events) await entitlement.getState().dispatch(event)
    })
  const announced = () => announce.mock.calls.map(([message]) => message)
  return { apply, announced }
}

afterEach(() => {
  jest.restoreAllMocks()
})

describe('PurchaseFeedback', () => {
  it('announces each step of a purchase to VoiceOver, ending with the confirmed access', async () => {
    const { apply, announced } = await setup()

    await apply(
      { type: 'purchaseStarted' },
      { type: 'storeSucceeded', transactionId: 'tx-1' },
      {
        type: 'backendConfirmed',
        transactionId: 'tx-1',
        access: { kind: 'active', productId: ALL_ACCESS_PRODUCT.id, grantedAt: 1 },
      }
    )

    expect(announced()).toEqual([
      'Purchasing',
      'Paid. Confirming your access',
      'Subscription active. Unlimited messages',
    ])
  })

  it('announces a cancelled purchase as a neutral outcome', async () => {
    const { apply, announced } = await setup()

    await apply({ type: 'purchaseStarted' }, { type: 'storeCancelled', message: 'x' })

    expect(announced().at(-1)).toBe('Purchase cancelled. You were not charged')
  })
})
