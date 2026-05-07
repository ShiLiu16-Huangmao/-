// ─── Shared utilities, (de)serialization helpers ───

/** Type-safe event emitter used as the module communication bus */
export class TypedEventEmitter<EventMap extends Record<string, unknown>> {
  private handlers = new Map<string, Set<(...args: unknown[]) => void>>();

  on<E extends keyof EventMap & string>(
    event: E,
    handler: (payload: EventMap[E]) => void,
  ): () => void {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, new Set());
    }
    this.handlers.get(event)!.add(handler as (...args: unknown[]) => void);
    return () => this.off(event, handler);
  }

  off<E extends keyof EventMap & string>(
    event: E,
    handler: (payload: EventMap[E]) => void,
  ): void {
    this.handlers.get(event)?.delete(handler as (...args: unknown[]) => void);
  }

  emit<E extends keyof EventMap & string>(event: E, payload: EventMap[E]): void {
    this.handlers.get(event)?.forEach((h) => {
      try {
        h(payload);
      } catch (err) {
        console.error(`[EventBus] Error in handler for "${event}":`, err);
      }
    });
  }

  removeAllListeners(): void {
    this.handlers.clear();
  }
}

/** Simple deferral utility */
export function defer(): {
  promise: Promise<void>;
  resolve: () => void;
  reject: (err: Error) => void;
} {
  let resolve!: () => void;
  let reject!: (err: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Sleep for ms */
export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** Format duration in ms to mm:ss */
export function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

/** Simple logger with module tag */
export function createLogger(module: string) {
  const prefix = `[${module}]`;
  return {
    info: (msg: string, ...args: unknown[]) =>
      console.log(`${prefix} ${msg}`, ...args),
    warn: (msg: string, ...args: unknown[]) =>
      console.warn(`${prefix} ${msg}`, ...args),
    error: (msg: string, ...args: unknown[]) =>
      console.error(`${prefix} ${msg}`, ...args),
    debug: (msg: string, ...args: unknown[]) => {
      if (process.env.NODE_ENV !== 'production') {
        console.debug(`${prefix} ${msg}`, ...args);
      }
    },
  };
}
