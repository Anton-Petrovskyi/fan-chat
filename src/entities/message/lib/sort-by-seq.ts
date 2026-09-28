import type { ServerMessage } from '@/entities/message/model/types'

/** Server order: ascending `seq`. Returns a new array; the input is not touched. */
export function sortBySeq(messages: readonly ServerMessage[]): ServerMessage[] {
  return [...messages].sort((a, b) => a.seq - b.seq)
}
