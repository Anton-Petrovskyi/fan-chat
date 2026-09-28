import type { ServerMessage } from '@/entities/message'

/**
 * `lastSeq` after `messages` (ascending seq) arrived. It moves up only over an unbroken run
 * `lastSeq + 1, lastSeq + 2, …`, so a message that arrives after a hole does not hide the hole:
 * the next catch-up asks for everything after the hole.
 */
export function advanceLastSeq(lastSeq: number, messages: readonly ServerMessage[]): number {
  let next = lastSeq
  for (let index = firstIndexAbove(messages, lastSeq); index < messages.length; index += 1) {
    if (messages[index].seq !== next + 1) break
    next += 1
  }
  return next
}

/**
 * True when a message above an advanced `lastSeq` is loaded: something below it is missing and a
 * catch-up has to fill the hole.
 */
export function hasGapAbove(lastSeq: number, messages: readonly ServerMessage[]): boolean {
  return messages.length > 0 && messages[messages.length - 1].seq > lastSeq
}

/** Scans from the end: only the few newest messages are ever above `lastSeq`. */
function firstIndexAbove(messages: readonly ServerMessage[], seq: number): number {
  let index = messages.length
  while (index > 0 && messages[index - 1].seq > seq) index -= 1
  return index
}
