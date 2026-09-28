import type { Creator } from '@/entities/creator/model/types'

/** The creator this chat is with, as in the Figma design. */
export const CREATOR: Creator = {
  id: 'creator-ethan-shoots',
  name: 'Ethan Shoots',
  handle: '@ethan_shoots',
  avatar: require('@/assets/images/avatar-header.png'),
}

/** The signed-in fan. There is no login in this demo, so the id is fixed. */
export const CURRENT_FAN_ID = 'fan-current'
