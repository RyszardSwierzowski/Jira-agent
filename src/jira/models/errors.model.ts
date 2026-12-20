export type JiraErrorKind =
  | 'unauthorized' // 401 – zły e-mail/token
  | 'forbidden' // 403 – brak uprawnień (np. bot nie jest w projekcie)
  | 'not-found' // 404 – brak zadania albo brak do niego dostępu
  | 'rate-limited' // 429 – za dużo zapytań
  | 'other';

export class JiraApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly kind: JiraErrorKind,
    /** Sekundy z nagłówka Retry-After (tylko dla 429). */
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'JiraApiError';
  }
}
