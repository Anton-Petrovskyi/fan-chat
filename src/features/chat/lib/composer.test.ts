import { canSendText, getComposerAction } from './composer'

describe('getComposerAction', () => {
  it.each([
    ['the quota is not known yet', null, false, 'send'],
    ['messages are left', { kind: 'limited', limit: 5, remaining: 1 }, false, 'send'],
    ['the free messages are used up', { kind: 'limited', limit: 5, remaining: 0 }, false, 'subscribe'],
    ['used up, but access is active', { kind: 'limited', limit: 5, remaining: 0 }, true, 'send'],
    ['unlimited', { kind: 'unlimited' }, false, 'send'],
  ] as const)('%s: %s', (_, quota, hasAccess, action) => {
    expect(getComposerAction(quota, hasAccess)).toBe(action)
  })
})

describe('canSendText', () => {
  it('needs something besides whitespace', () => {
    expect(canSendText('  \n ')).toBe(false)
    expect(canSendText(' hi ')).toBe(true)
  })
})
