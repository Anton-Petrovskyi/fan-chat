import type { ServerMessage } from '@/shared/api'
import { createSeededRandom, deriveSeed, pickOne, randomInt } from '@/shared/lib'
import type { RandomSource } from '@/shared/lib'

import { serverIdFor } from './chat-server-state'

// Messages come in bursts a few seconds apart; bursts are about three hours apart, so the day
// changes every ~200 messages and day separators show up while scrolling.
const MESSAGES_PER_BURST = 25
const MESSAGE_GAP_MS = 4_000
const BURST_GAP_MS = 3 * 60 * 60 * 1_000
/** Gives each burst its own random stream, apart from the per-message streams. */
const BURST_SEED_SALT = 0x5bd1e995
const FAN_SHARE = 0.45
const PHRASES_PER_MESSAGE = [1, 1, 1, 2, 2, 3, 4] as const

// Hot path (50,000 calls in the test): no global lookups per message; see `seeded-random.ts`.
const { floor } = Math
const { isInteger } = Number

export type HistoryOptions = {
  seed: number
  size: number
  /** Time of the newest history message. Fixed at the server's first launch. */
  endsAt: number
  fanId: string
  creatorId: string
}

export type HistoryGenerator = {
  readonly size: number
  /** Message `seq` (1…size). Pure: the same options and seq always give the same message. */
  messageAt(seq: number): ServerMessage
}

/** The generated history. Nothing is stored: message N is computed from `deriveSeed(seed, N)`. */
export function createHistoryGenerator(options: HistoryOptions): HistoryGenerator {
  return { size: options.size, messageAt: (seq) => generateMessage(options, seq) }
}

/** Text of a message the creator sends after the history. Pure in `seed` and `seq`. */
export function generateCreatorText(seed: number, seq: number): string {
  return buildText(createSeededRandom(deriveSeed(seed, seq)), CREATOR_PHRASES)
}

function generateMessage(options: HistoryOptions, seq: number): ServerMessage {
  const { seed, size, fanId, creatorId } = options
  if (!isInteger(seq) || seq < 1 || seq > size) {
    throw new RangeError(`The history has no message ${seq}`)
  }
  const random = createSeededRandom(deriveSeed(seed, seq))
  const fromFan = random() < FAN_SHARE
  return {
    serverId: serverIdFor(seq),
    seq,
    authorId: fromFan ? fanId : creatorId,
    text: buildText(random, fromFan ? FAN_PHRASES : CREATOR_PHRASES),
    createdAt: timestampOf(options, seq, random),
  }
}

/** O(1) per message. Both jitters stay under half their gap, so time strictly grows with seq. */
function timestampOf({ seed, size, endsAt }: HistoryOptions, seq: number, random: RandomSource): number {
  const fromEnd = size - seq
  const burst = floor(fromEnd / MESSAGES_PER_BURST)
  const inBurst = fromEnd % MESSAGES_PER_BURST
  const burstJitter =
    burst === 0
      ? 0
      : randomInt(createSeededRandom(deriveSeed(seed ^ BURST_SEED_SALT, burst)), 0, BURST_GAP_MS / 2)
  const messageJitter = randomInt(random, 0, MESSAGE_GAP_MS / 2 - 1)
  return endsAt - burst * BURST_GAP_MS - burstJitter - inBurst * MESSAGE_GAP_MS - messageJitter
}

function buildText(random: RandomSource, phrases: readonly [string, ...string[]]): string {
  const count = pickOne(random, PHRASES_PER_MESSAGE)
  let text = pickOne(random, phrases)
  for (let index = 1; index < count; index += 1) text += ` ${pickOne(random, phrases)}`
  return text
}

const FAN_PHRASES = [
  'Hey!',
  'Love your latest set.',
  'That lighting is unreal.',
  'When is the next drop?',
  'Thanks for the reply!',
  'Could you do a behind-the-scenes post?',
  'Which lens did you use?',
  'Big fan since day one.',
  'Haha, that is amazing',
  'Good morning!',
  'Any tips for shooting at night?',
  'The colours in that one are perfect.',
  'Just renewed, worth it.',
  'Hope the trip was fun.',
  'Is the print still available?',
  'That made my day 🙌',
  'Okay, noted!',
  'What does your editing look like?',
  'Can not wait for Friday.',
  'You should do a Q&A.',
] as const

const CREATOR_PHRASES = [
  'Thank you so much!',
  'Glad you liked it.',
  'New set drops Friday.',
  'Shot it on a 35mm, wide open.',
  'Behind-the-scenes coming soon 📸',
  'Haha, right?',
  'Good morning to you too',
  'Mostly natural light on that one.',
  'I will post the edit tomorrow.',
  'Appreciate you being here.',
  'The trip was great, lots to share.',
  'Prints are back in stock next week.',
  'Night shots: tripod and patience.',
  'Let me think about it.',
  'That means a lot.',
  'More soon, stay tuned.',
  'Yes! Saving that idea.',
  'Editing all weekend.',
  'Honestly, it was a happy accident.',
  'Can not share that one yet.',
] as const
