import type {
  Access,
  Entitlement,
  EntitlementError,
  EntitlementFlow,
} from '@/entities/entitlement/model/types'
import { assertNever } from '@/shared/lib'

export type EntitlementEvent =
  | { type: 'purchaseStarted' }
  | { type: 'storeSucceeded'; transactionId: string }
  | { type: 'storeCancelled'; message: string }
  | { type: 'storeFailed'; message: string }
  | { type: 'confirmationStarted' }
  | { type: 'backendConfirmed'; transactionId: string; access: Access }
  | { type: 'backendRejected'; transactionId: string; message: string }
  | { type: 'backendUnreachable'; transactionId: string; message: string }
  | { type: 'restoreStarted' }
  | { type: 'restoreFinished' }
  | { type: 'reset' }

export const INITIAL_ENTITLEMENT: Entitlement = {
  access: { kind: 'none' },
  flow: 'idle',
  pendingTransactionId: null,
  processedTransactionIds: [],
  lastError: null,
}

/**
 * Pure reducer for paid access.
 * - Access changes only on `backendConfirmed`. Store results and failures never touch it.
 * - An event outside its flow, or about a transaction already processed, is ignored and returns
 *   the same state object, so a repeat causes no write and no re-render.
 * - One flow at a time, started only from `idle`. No new purchase while a paid transaction still
 *   waits for confirmation: that would charge twice.
 */
export function entitlementMachine(state: Entitlement, event: EntitlementEvent): Entitlement {
  switch (event.type) {
    case 'purchaseStarted':
      return startPurchase(state)
    case 'storeSucceeded':
      return applyStorePayment(state, event.transactionId)
    case 'storeCancelled':
      return endStoreStep(state, { code: 'cancelled', message: event.message })
    case 'storeFailed':
      return endStoreStep(state, { code: 'failed', message: event.message })
    case 'confirmationStarted':
      return startConfirmation(state)
    case 'backendConfirmed':
      if (!awaitsBackend(state, event.transactionId)) return state
      return { ...settleTransaction(state, event.transactionId), access: event.access, lastError: null }
    case 'backendRejected':
      if (!awaitsBackend(state, event.transactionId)) return state
      return {
        ...settleTransaction(state, event.transactionId),
        lastError: { code: 'rejected', message: event.message },
      }
    case 'backendUnreachable':
      return keepPending(state, event.transactionId, event.message)
    case 'restoreStarted':
      return state.flow === 'idle' ? { ...state, flow: 'restoring', lastError: null } : state
    case 'restoreFinished':
      return finishRestore(state)
    case 'reset':
      return INITIAL_ENTITLEMENT
    default:
      return assertNever(event)
  }
}

function startPurchase(state: Entitlement): Entitlement {
  if (state.flow !== 'idle' || state.pendingTransactionId !== null) return state
  return { ...state, flow: 'purchasing', lastError: null }
}

function applyStorePayment(state: Entitlement, transactionId: string): Entitlement {
  if (state.flow !== 'purchasing') return state
  // The store re-delivered a transaction that was already applied: nothing left to confirm.
  if (isProcessed(state, transactionId)) return { ...state, flow: 'idle' }
  return { ...state, flow: 'confirming', pendingTransactionId: transactionId, lastError: null }
}

function endStoreStep(state: Entitlement, error: EntitlementError): Entitlement {
  if (state.flow !== 'purchasing' && state.flow !== 'restoring') return state
  return { ...state, flow: 'idle', lastError: error }
}

/** "Try again", or resuming after a restart: asks the backend again about the pending transaction. */
function startConfirmation(state: Entitlement): Entitlement {
  if (state.flow !== 'idle' || state.pendingTransactionId === null) return state
  return { ...state, flow: 'confirming', lastError: null }
}

/** The backend could not be asked. The store already took the money, so the transaction stays pending. */
function keepPending(state: Entitlement, transactionId: string, message: string): Entitlement {
  if (!awaitsBackend(state, transactionId)) return state
  return {
    ...state,
    flow: afterBackendAnswer(state.flow),
    pendingTransactionId: transactionId,
    lastError: { code: 'unreachable', message },
  }
}

function finishRestore(state: Entitlement): Entitlement {
  if (state.flow !== 'restoring') return state
  const nothingRestored: EntitlementError | null =
    state.access.kind === 'none'
      ? { code: 'nothing-to-restore', message: 'No restored transaction granted access' }
      : null
  return { ...state, flow: 'idle', lastError: state.lastError ?? nothingRestored }
}

/** Confirming handles only the pending transaction; restoring handles any not yet processed. */
function awaitsBackend(state: Entitlement, transactionId: string): boolean {
  if (isProcessed(state, transactionId)) return false
  if (state.flow === 'confirming') return transactionId === state.pendingTransactionId
  return state.flow === 'restoring'
}

/** The backend answered for good: the transaction is processed and no longer pending. */
function settleTransaction(state: Entitlement, transactionId: string): Entitlement {
  return {
    ...state,
    flow: afterBackendAnswer(state.flow),
    pendingTransactionId: state.pendingTransactionId === transactionId ? null : state.pendingTransactionId,
    processedTransactionIds: [...state.processedTransactionIds, transactionId],
  }
}

/** A restore goes on with its next transaction; a confirmation is over. */
function afterBackendAnswer(flow: EntitlementFlow): EntitlementFlow {
  return flow === 'restoring' ? 'restoring' : 'idle'
}

function isProcessed(state: Entitlement, transactionId: string): boolean {
  return state.processedTransactionIds.includes(transactionId)
}
