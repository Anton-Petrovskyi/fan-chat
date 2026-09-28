import { act, fireEvent, render, screen } from '@testing-library/react-native'

import { createEntitlementStore } from '@/entities/entitlement'
import type { Access, EntitlementEvent } from '@/entities/entitlement'
import { PaywallContext } from '@/features/paywall/model/paywall-context'
import { PurchaseFlow } from '@/features/paywall/model/purchase-flow'
import { ALL_ACCESS_PRODUCT, createMockServices } from '@/mocks'
import { settle } from '@/mocks/test-utils'
import { MOCK_LATENCY_MS } from '@/shared/config'
import { CounterIdGenerator, systemClock } from '@/shared/lib'
import { MemoryStorage } from '@/shared/storage'

import { PaywallPanel } from './paywall-panel'

const ACTIVE: Access = { kind: 'active', productId: ALL_ACCESS_PRODUCT.id, grantedAt: 1 }
const PAID: EntitlementEvent[] = [
  { type: 'purchaseStarted' },
  { type: 'storeSucceeded', transactionId: 'tx-1' },
]

async function setup({ loadProducts = true } = {}) {
  const storage = new MemoryStorage()
  const services = createMockServices({ storage, clock: systemClock, ids: new CounterIdGenerator('tx') })
  const entitlement = createEntitlementStore({ storage })
  const { purchaseStore, billingBackend } = services
  const purchaseFlow = new PurchaseFlow({ purchaseStore, billingBackend, entitlement })
  if (loadProducts) await settle(() => purchaseFlow.loadProducts())
  await render(
    <PaywallContext value={{ entitlement, purchaseFlow }}>
      <PaywallPanel onClose={jest.fn()} />
    </PaywallContext>
  )
  /** Drives the real entitlement store, as the purchase flow would. */
  const apply = (...events: EntitlementEvent[]) =>
    act(async () => {
      for (const event of events) await entitlement.getState().dispatch(event)
    })
  return { apply }
}

beforeEach(() => {
  jest.useFakeTimers()
})

afterEach(() => {
  jest.useRealTimers()
})

describe('PaywallPanel', () => {
  it.each([
    ['no access', 'Subscribe · $9.99/month', true, []],
    ['purchasing', 'Purchasing…', false, [PAID[0]]],
    ['store paid, backend confirming', 'Paid · confirming access…', false, PAID],
    [
      'backend unreachable',
      'Try again',
      true,
      [...PAID, { type: 'backendUnreachable', transactionId: 'tx-1', message: 'x' }],
    ],
    ['restoring', 'Restoring…', false, [{ type: 'restoreStarted' }]],
    [
      'active',
      'Active · Unlimited messages',
      false,
      [...PAID, { type: 'backendConfirmed', transactionId: 'tx-1', access: ACTIVE }],
    ],
  ] as const)('%s: the button says "%s", enabled: %s', async (_, label, enabled, events) => {
    const { apply } = await setup()

    await apply(...events)

    const button = screen.getByRole('button', { name: label })
    if (enabled) expect(button).toBeEnabled()
    else expect(button).toBeDisabled()
  })

  it.each([
    ['cancelled', 'Purchase cancelled', [PAID[0], { type: 'storeCancelled', message: 'x' }]],
    ['failed', 'The purchase did not go through', [PAID[0], { type: 'storeFailed', message: 'x' }]],
    [
      'rejected',
      'We could not verify this purchase',
      [...PAID, { type: 'backendRejected', transactionId: 'tx-1', message: 'x' }],
    ],
    [
      'unreachable',
      'Paid, but we could not confirm your access yet',
      [...PAID, { type: 'backendUnreachable', transactionId: 'tx-1', message: 'x' }],
    ],
    [
      'nothing-to-restore',
      'No earlier purchase to restore',
      [{ type: 'restoreStarted' }, { type: 'restoreFinished' }],
    ],
  ] as const)('%s: says "%s…" in words', async (_, text, events) => {
    const { apply } = await setup()

    await apply(...events)

    expect(screen.getByText(text, { exact: false })).toBeVisible()
  })

  it('says "Simulated billing" before the price has loaded, and Subscribe waits for the price', async () => {
    await setup({ loadProducts: false })

    expect(screen.getByText('Simulated billing')).toBeVisible()
    expect(screen.getByText('Loading the price…')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Subscribe' })).toBeDisabled()
  })

  it('says "Simulated billing" beside the price, and in every purchase state', async () => {
    const { apply } = await setup()
    const seen = [screen.queryByText('Simulated billing')]

    await apply(...PAID)
    seen.push(screen.queryByText('Simulated billing'))
    await apply({ type: 'backendConfirmed', transactionId: 'tx-1', access: ACTIVE })
    seen.push(screen.queryByText('Simulated billing'))

    expect(screen.getByText('$9.99')).toBeVisible()
    seen.forEach((chip) => expect(chip).toBeVisible())
  })

  it('pressing Subscribe starts the purchase; the button stays busy until the backend confirms', async () => {
    await setup()

    await fireEvent.press(screen.getByRole('button', { name: 'Subscribe · $9.99/month' }))

    expect(screen.getByRole('button', { name: 'Purchasing…' })).toBeBusy()
    await act(() => jest.advanceTimersByTimeAsync(MOCK_LATENCY_MS))
    expect(screen.getByRole('button', { name: 'Paid · confirming access…' })).toBeBusy()
    await act(() => jest.runAllTimersAsync())
    expect(screen.getByRole('button', { name: 'Active · Unlimited messages' })).toBeDisabled()
  })
})
