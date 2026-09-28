import type { ServerMessage } from '@/entities/message'

import { mergeMessages } from './merge-messages'

const message = (seq: number, patch: Partial<ServerMessage> = {}): ServerMessage => ({
  serverId: `srv-${seq}`,
  seq,
  authorId: 'creator',
  text: `#${seq}`,
  createdAt: seq * 1_000,
  ...patch,
})

const seqs = (messages: readonly ServerMessage[]) => messages.map((item) => item.seq)

describe('mergeMessages', () => {
  it('keeps seq order: older pages go before, pushes after, stragglers in between', () => {
    const current = [message(10), message(11), message(14)]

    expect(seqs(mergeMessages(current, [message(9), message(8)]))).toEqual([8, 9, 10, 11, 14])
    expect(seqs(mergeMessages(current, [message(15)]))).toEqual([10, 11, 14, 15])
    expect(seqs(mergeMessages(current, [message(13), message(12)]))).toEqual([10, 11, 12, 13, 14])
  })

  it('repeated server responses do not add copies or reorder the thread', () => {
    const current = [message(1), message(2), message(3)]

    const once = mergeMessages(current, [message(4), message(5)])
    const twice = mergeMessages(once, [message(4), message(5)])
    const overlapping = mergeMessages(twice, [message(3), message(4)])

    expect(seqs(once)).toEqual([1, 2, 3, 4, 5])
    expect(twice).toBe(once)
    expect(overlapping).toBe(once)
  })

  it('returns the same array when the batch is empty or only repeats known messages', () => {
    const current = [message(1), message(2)]

    expect(mergeMessages(current, [])).toBe(current)
    expect(mergeMessages(current, [message(2), message(1)])).toBe(current)
  })

  it('never appends a second message with a client id that is already confirmed', () => {
    const current = [message(1, { clientId: 'c1' })]

    const merged = mergeMessages(current, [message(7, { clientId: 'c1' })])

    expect(merged).toBe(current)
  })

  it('adds a message only once when the same batch carries it twice', () => {
    const merged = mergeMessages([], [message(1), message(2, { clientId: 'c2' }), message(1), message(2)])

    expect(seqs(merged)).toEqual([1, 2])
  })

  it('replaces a message whose content changed, keeping its place and the other references', () => {
    const current = [message(1), message(2), message(3)]
    const edited = message(2, { text: 'edited' })

    const merged = mergeMessages(current, [edited])

    expect(merged).not.toBe(current)
    expect(merged).toEqual([current[0], edited, current[2]])
    expect(merged[0]).toBe(current[0])
  })
})
