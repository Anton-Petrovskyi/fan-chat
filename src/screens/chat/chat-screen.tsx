import { View } from 'react-native'

import { router } from 'expo-router'

import type { Entitlement } from '@/entities/entitlement'
import { ChatFeedback, Composer, MessageList, OfflineBanner } from '@/features/chat'
import { getAccessBadge, useEntitlement } from '@/features/paywall'
import { makeStyles } from '@/shared/theme'
import { Screen } from '@/shared/ui'

import { ChatHeader } from './components/chat-header'

/**
 * The fan's chat with the creator. Access comes from the paywall feature and reaches the chat as
 * props: the chat never imports the paywall. The offline banner floats over the conversation.
 */
export function ChatScreen() {
  const hasAccess = useEntitlement(selectHasAccess)
  const accessBadge = useEntitlement(getAccessBadge)
  const styles = useStyles()
  return (
    <Screen edges={TOP_EDGE}>
      <ChatHeader access={accessBadge} onOpenPaywall={openPaywall} onOpenDevTools={openDevTools} />
      <View style={styles.body}>
        <MessageList onSubscribe={openPaywall} />
        <OfflineBanner />
      </View>
      <Composer hasAccess={hasAccess} onSubscribe={openPaywall} />
      <ChatFeedback />
    </Screen>
  )
}

const TOP_EDGE = ['top'] as const

const selectHasAccess = (entitlement: Entitlement) => entitlement.access.kind === 'active'

function openPaywall() {
  router.push('/paywall')
}

function openDevTools() {
  router.push('/dev-tools')
}

const useStyles = makeStyles(() => ({
  body: { flex: 1 },
}))
