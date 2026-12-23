import type { JiraErrorKind } from './models/errors.model.js';

/** Zamienia kod HTTP odpowiedzi Jiry na rodzaj błędu. */
export function kindFromStatus(status: number): JiraErrorKind {
  switch (status) {
    case 401:
      return 'unauthorized';
    case 403:
      return 'forbidden';
    case 404:
      return 'not-found';
    case 429:
      return 'rate-limited';
    default:
      return 'other';
  }
}
