import { useSyncExternalStore } from 'react'
import { AccessibilityInfo } from 'react-native'
import { useReducedMotion as useReducedMotionAtStartup } from 'react-native-reanimated'

// Reanimated reads the setting once at startup; AccessibilityInfo tells us when it changes later.
// One app-wide listener, shared by every component that asks.
let changedTo: boolean | null = null
let isListening = false
const listeners = new Set<() => void>()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  if (!isListening) {
    isListening = true
    AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      changedTo = enabled
      listeners.forEach((notify) => notify())
    })
  }
  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot(): boolean | null {
  return changedTo
}

/** True when the user asked the system to reduce motion. Updates live when the setting changes. */
export function useReducedMotion(): boolean {
  const atStartup = useReducedMotionAtStartup()
  return useSyncExternalStore(subscribe, getSnapshot) ?? atStartup
}
