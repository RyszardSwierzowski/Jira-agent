import { JiraApiError } from '../models/jira/errors.model.js';
import type { BotIssueResult } from '../models/agent/handle-bot-issues.model.js';

/** Opisuje błąd do wypisania w konsoli; dla błędów Jiry podaje rodzaj i czas oczekiwania. */
export function describeError(error: unknown): string {
  if (error instanceof JiraApiError) {
    const hint: string =
      error.kind === 'rate-limited' ? ` (spróbuj za ${error.retryAfterSeconds ?? '?'} s)` : '';
    return `Błąd Jiry [${error.kind}]: ${error.message}${hint}`;
  }
  return error instanceof Error ? error.message : String(error);
}

/** Opisuje wynik obsługi zadania do wypisania w konsoli. */
export function describeResult(result: BotIssueResult): string {
  switch (result.outcome) {
    case 'handled':
      return `${result.key}: obsłużone`;
    case 'skipped':
      return `${result.key}: pominięte (${result.reason})`;
    case 'failed':
      return `${result.key}: błąd: ${describeError(result.error)}`;
  }
}
