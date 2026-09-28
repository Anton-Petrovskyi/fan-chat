import type { ServerMessage } from '@/entities/message/model/types'

import { sortBySeq } from './sort-by-seq'

const message = (seq: number): ServerMessage => ({
  serverId: `srv-${seq}`,
  seq,
  authorId: 'creator',
  text: `#${seq}`,
  createdAt: 0,
})

describe('sortBySeq', () => {
  it('orders by the server seq and leaves the input untouched', () => {
    const input = [message(3), message(1), message(2)]

    expect(sortBySeq(input).map((item) => item.seq)).toEqual([1, 2, 3])
    expect(input.map((item) => item.seq)).toEqual([3, 1, 2])
  })
})
