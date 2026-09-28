import { NetworkError } from '@/shared/api'
import type { FaultInjection } from '@/shared/api'
import { MOCK_LATENCY_MS } from '@/shared/config'
import type { Clock } from '@/shared/lib'

/** The connection between the app and the mock backend, driven by the `offline` flag. */
export class SimulatedNetwork {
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
    await this.clock.sleep(MOCK_LATENCY_MS)
    const result = await handle()
    this.assertOnline('The connection dropped before the response arrived')
    return result
  }

  private assertOnline(message: string): void {
    if (this.faults.get().offline) throw new NetworkError(message)
  }
}
