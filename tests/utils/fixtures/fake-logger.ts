import type { Logger } from '../../../src/models/utils/utils.model.js';

/** Tworzy logger, który zamiast wypisywać dopisuje wpisy do `entries`, np. `warn JAT-1: treść`. */
export function createFakeLogger(entries: string[] = [], context?: string): Logger {
  const prefix: string = context ? `${context}: ` : '';
  return {
    info: (message) => entries.push(`info ${prefix}${message}`),
    warn: (message) => entries.push(`warn ${prefix}${message}`),
    error: (message) => entries.push(`error ${prefix}${message}`),
    withContext: (newContext) => createFakeLogger(entries, newContext),
  };
}
