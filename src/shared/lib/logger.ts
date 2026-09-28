type LogLevel = 'debug' | 'info' | 'warn' | 'error'

const LEVEL_ORDER: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 }

// Silent under Jest; errors only in production builds.
const minLevel: LogLevel | null = process.env.NODE_ENV === 'test' ? null : __DEV__ ? 'debug' : 'error'

function isEnabled(level: LogLevel): boolean {
  return minLevel !== null && LEVEL_ORDER[level] >= LEVEL_ORDER[minLevel]
}

function write(level: LogLevel, message: string, details: unknown[]): void {
  if (!isEnabled(level)) return
  console[level](`[${level}] ${message}`, ...details)
}

/** The only place in the app that talks to `console`. */
export const logger = {
  debug: (message: string, ...details: unknown[]) => write('debug', message, details),
  info: (message: string, ...details: unknown[]) => write('info', message, details),
  warn: (message: string, ...details: unknown[]) => write('warn', message, details),
  error: (message: string, ...details: unknown[]) => write('error', message, details),
}
