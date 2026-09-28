import { fireEvent, render, screen } from '@testing-library/react-native'

import { IconButton } from './icon-button'

describe('IconButton', () => {
  it('exposes its label and role to assistive technology', async () => {
    await render(<IconButton icon="send" accessibilityLabel="Send message" onPress={jest.fn()} />)

    expect(screen.getByRole('button', { name: 'Send message' })).toBeEnabled()
  })

  it('calls onPress when enabled', async () => {
    const onPress = jest.fn()
    await render(<IconButton icon="send" accessibilityLabel="Send message" onPress={onPress} />)

    await fireEvent.press(screen.getByRole('button', { name: 'Send message' }))

    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('is announced as disabled and ignores presses when disabled', async () => {
    const onPress = jest.fn()
    await render(<IconButton icon="send" accessibilityLabel="Send message" onPress={onPress} disabled />)

    const button = screen.getByRole('button', { name: 'Send message' })
    await fireEvent.press(button)

    expect(button).toBeDisabled()
    expect(onPress).not.toHaveBeenCalled()
  })
})
