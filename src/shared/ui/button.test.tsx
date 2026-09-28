import { fireEvent, render, screen } from '@testing-library/react-native'

import { Button } from './button'

describe('Button', () => {
  it('is a button named by its visible label and calls onPress', async () => {
    const onPress = jest.fn()
    await render(<Button label="Subscribe" onPress={onPress} />)

    await fireEvent.press(screen.getByRole('button', { name: 'Subscribe' }))

    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('is announced as disabled and ignores presses when disabled', async () => {
    const onPress = jest.fn()
    await render(<Button label="Subscribe" onPress={onPress} disabled />)

    const button = screen.getByRole('button', { name: 'Subscribe' })
    await fireEvent.press(button)

    expect(button).toBeDisabled()
    expect(onPress).not.toHaveBeenCalled()
  })

  it('while busy is announced as busy and cannot be pressed', async () => {
    const onPress = jest.fn()
    await render(<Button label="Purchasing…" onPress={onPress} busy />)

    const button = screen.getByRole('button', { name: 'Purchasing…' })
    await fireEvent.press(button)

    expect(button).toBeBusy()
    expect(button).toBeDisabled()
    expect(onPress).not.toHaveBeenCalled()
  })

  it('when muted still presses and is not announced as disabled', async () => {
    const onPress = jest.fn()
    await render(<Button label="Confirming access…" onPress={onPress} muted />)

    const button = screen.getByRole('button', { name: 'Confirming access…' })
    await fireEvent.press(button)

    expect(button).toBeEnabled()
    expect(onPress).toHaveBeenCalledTimes(1)
  })
})
