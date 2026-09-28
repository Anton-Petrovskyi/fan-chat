import type { ScrollViewProps } from 'react-native'
import { KeyboardChatScrollView } from 'react-native-keyboard-controller'

import { useComposerInset } from '@/features/chat/model/use-composer-inset'

/**
 * The list's scroll view. It moves the conversation up with the keyboard by exactly as much as the
 * composer moves, so the newest message stays right above it. FlashList passes its ref in `props`.
 */
export function ChatScrollView(props: ScrollViewProps) {
  const { keyboardOffset } = useComposerInset()
  return (
    <KeyboardChatScrollView
      automaticallyAdjustContentInsets={false}
      contentInsetAdjustmentBehavior="never"
      offset={keyboardOffset}
      {...props}
    />
  )
}
