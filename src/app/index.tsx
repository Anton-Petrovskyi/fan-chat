import { ChatScreen } from '@/screens/chat'

// Expo Router renders this when the screen throws; the name is the router's convention.
export { ChatErrorFallback as ErrorBoundary } from '@/screens/chat'

export default function ChatRoute() {
  return <ChatScreen />
}
