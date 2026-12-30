import type { JiraErrorKind } from '../models/jira/errors.model.js';
import { HttpStatus } from '../models/jira/http.model.js';

/** Zamienia status HTTP odpowiedzi Jiry na rodzaj błędu; nieobsługiwane statusy dają `other`. */
export function kindFromStatus(status: HttpStatus): JiraErrorKind {
  switch (status) {
    case HttpStatus.Unauthorized:
      return 'unauthorized';
    case HttpStatus.Forbidden:
      return 'forbidden';
    case HttpStatus.NotFound:
      return 'not-found';
    case HttpStatus.TooManyRequests:
      return 'rate-limited';
    default:
      return 'other';
  }
}
