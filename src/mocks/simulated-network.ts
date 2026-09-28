import { NetworkError } from '@/shared/api'
import type { FaultInjection } from '@/shared/api'
import { MOCK_LATENCY_MS } from '@/shared/config'
import type { Clock } from '@/shared/lib'

/** The connection between the app and the mock backend, driven by the `offline` flag. */
export class SimulatedNetwork {
  /** Bumped by `dropConnections`: a request begun before it gets no answer. */
  private generation = 0

  constructor(
    private readonly clock: Clock,
    private readonly faults: FaultInjection
  ) {}

  /**
   * One round trip: fails at once when offline, waits for the latency, runs the server-side work,
   * and loses the response (the work stays done) if the connection dropped meanwhile.
   */
  async request<T>(handle: () => T | Promise<T>): Promise<T> {
    this.assertOnline('No connection')
    const generation = this.generation
    await this.clock.sleep(MOCK_LATENCY_MS)
    this.assertConnected(generation)
    const result = await handle()
    this.assertOnline('The connection dropped before the response arrived')
    this.assertConnected(generation)
    return result
  }

  /**
   * The server restarts: requests still waiting fail with `NetworkError` before the server sees
   * them, and requests it is working on lose their response. Nothing sent before a reset can land
   * in the state after it.
   */
  dropConnections(): void {
    this.generation += 1
  }

  private assertOnline(message: string): void {
    if (this.faults.get().offline) throw new NetworkError(message)
  }

  private assertConnected(generation: number): void {
    if (generation !== this.generation) throw new NetworkError('The server restarted during the request')
  }
}
