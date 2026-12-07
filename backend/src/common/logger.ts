export interface AppLogger {
  log: (message: unknown) => void;
  warn: (message: unknown) => void;
  error: (message: unknown, trace?: string) => void;
}

function formatMessage(message: unknown): string {
  return typeof message === 'string' ? message : JSON.stringify(message);
}

export function createLogger(context: string): AppLogger {
  const prefix = `[${context}]`;
  return {
    log(message: unknown) {
      if (process.env.NODE_ENV === 'test') return;
      console.log(`${prefix} ${formatMessage(message)}`);
    },
    warn(message: unknown) {
      if (process.env.NODE_ENV === 'test') return;
      console.warn(`${prefix} WARN ${formatMessage(message)}`);
    },
    error(message: unknown, trace?: string) {
      if (process.env.NODE_ENV === 'test') return;
      console.error(`${prefix} ERROR ${formatMessage(message)}`);
      if (trace) console.error(trace);
    },
  };
}
