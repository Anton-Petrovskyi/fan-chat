import { fireEvent, render, screen } from '@testing-library/react-native'

import type { AccessBadge } from '@/features/paywall'

import { ChatHeader } from './chat-header'

async function setup(access: AccessBadge) {
  const onOpenPaywall = jest.fn()
  const onOpenDevTools = jest.fn()
  await render(<ChatHeader access={access} onOpenPaywall={onOpenPaywall} onOpenDevTools={onOpenDevTools} />)
  return { onOpenPaywall, onOpenDevTools }
}

describe('ChatHeader', () => {
  it.each([
    ['subscribe', 'Subscribe'],
    ['active', 'Fan in All Access'],
  ] as const)('with access "%s" the button says "%s" and opens the paywall', async (access, label) => {
    const { onOpenPaywall } = await setup(access)

    await fireEvent.press(screen.getByRole('button', { name: label }))

    expect(onOpenPaywall).toHaveBeenCalledTimes(1)
  })

  it('says "Confirming access…" while the payment waits for the backend, and still opens the paywall', async () => {
    const { onOpenPaywall } = await setup('confirming')

    const button = screen.getByRole('button', { name: 'Confirming access…' })
    await fireEvent.press(button)

    expect(button).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'Subscribe' })).toBeNull()
    expect(onOpenPaywall).toHaveBeenCalledTimes(1)
  })

  it('opens the developer tools from the menu; the back arrow is disabled', async () => {
    const { onOpenDevTools } = await setup('subscribe')

    await fireEvent.press(screen.getByRole('button', { name: 'Developer tools' }))

    expect(onOpenDevTools).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled()
  })
})
