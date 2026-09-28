import { sortBySeq } from '@/entities/message'
import type { ServerMessage } from '@/entities/message'

/**
 * The confirmed messages after the server sent `incoming` (a page, a push or a send response).
 *
 * - Idempotent by `serverId`: a known message is replaced only when its content changed.
 * - Never adds a copy: a message whose `serverId` or `clientId` is already there is not appended.
 * - Keeps ascending `seq` order, whatever order `incoming` arrives in.
 * - Returns `current` itself when nothing changed, so the list neither re-renders nor jumps.
 *
 * The outbox half of a merge (dropping the item whose client id came back) is the `confirmed`
 * action in `outbox-reducer.ts`; `buildThreadItems` hides such an item until that has run.
 */
export function mergeMessages(
  current: readonly ServerMessage[],
  incoming: readonly ServerMessage[]
): readonly ServerMessage[] {
  if (incoming.length === 0) return current

  const indexByServerId = new Map<string, number>()
  const clientIds = new Set<string>()
  current.forEach((message, index) => {
    indexByServerId.set(message.serverId, index)
    if (message.clientId !== undefined) clientIds.add(message.clientId)
  })

  let replaced: ServerMessage[] | null = null
  let seqChanged = false
  const added: ServerMessage[] = []
  const addedServerIds = new Set<string>()

  for (const message of incoming) {
    const index = indexByServerId.get(message.serverId)
    if (index !== undefined) {
      const known = (replaced ?? current)[index]
      if (isSameMessage(known, message)) continue
      replaced ??= [...current]
      replaced[index] = message
      seqChanged ||= known.seq !== message.seq
      continue
    }
    if (addedServerIds.has(message.serverId)) continue
    if (message.clientId !== undefined) {
      if (clientIds.has(message.clientId)) continue
      clientIds.add(message.clientId)
    }
    addedServerIds.add(message.serverId)
    added.push(message)
  }

  const base = replaced ?? current
  // A server never moves a message to another seq; if one did, order is rebuilt rather than trusted.
  const ordered = seqChanged ? sortBySeq(base) : base
  return added.length === 0 ? ordered : mergeSorted(ordered, sortBySeq(added))
}

function isSameMessage(a: ServerMessage, b: ServerMessage): boolean {
  return (
    a.seq === b.seq &&
    a.clientId === b.clientId &&
    a.authorId === b.authorId &&
    a.text === b.text &&
    a.createdAt === b.createdAt
  )
}

/** Merges two lists that are each sorted by seq. Pushes append and older pages prepend in O(n). */
function mergeSorted(a: readonly ServerMessage[], b: readonly ServerMessage[]): ServerMessage[] {
  if (a.length === 0) return [...b]
  if (b[0].seq > a[a.length - 1].seq) return [...a, ...b]
  if (b[b.length - 1].seq < a[0].seq) return [...b, ...a]

  const result: ServerMessage[] = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    if (a[i].seq <= b[j].seq) {
      result.push(a[i])
      i += 1
    } else {
      result.push(b[j])
      j += 1
    }
  }
  for (; i < a.length; i += 1) result.push(a[i])
  for (; j < b.length; j += 1) result.push(b[j])
  return result
}
