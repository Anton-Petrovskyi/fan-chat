/** Messages per request, both for the first load and for each older page. */
export const PAGE_SIZE = 50

/** Messages in the generated history the mock server starts with. */
export const HISTORY_SIZE = 50_000

/** Seed of the generated history. Same seed, same 50,000 messages on every install. */
export const HISTORY_SEED = 20_260_928

/** The design's composer counter ("0/400"). The mock server rejects longer texts. */
export const MAX_MESSAGE_LENGTH = 400

/** Messages a fan can send without a subscription. */
export const FREE_MESSAGE_QUOTA = 5

/** Simulated round trip of every mock server and store call. */
export const MOCK_LATENCY_MS = 500

/** How long the mock billing backend takes to confirm a purchase in "delayed" mode. */
export const CONFIRMATION_DELAY_MS = 5_000
