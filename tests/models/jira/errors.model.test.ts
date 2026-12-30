import { describe, expect, it } from 'vitest';
import { JiraApiError } from '../../../src/models/jira/errors.model.js';
import { HttpStatus } from '../../../src/models/jira/http.model.js';

describe('JiraApiError', () => {
  it('przechowuje status, rodzaj i Retry-After', () => {
    const error: JiraApiError = new JiraApiError(
      'limit',
      HttpStatus.TooManyRequests,
      'rate-limited',
      30,
    );
    expect(error).toBeInstanceOf(Error);
    expect(error).toMatchObject({
      name: 'JiraApiError',
      message: 'limit',
      status: HttpStatus.TooManyRequests,
      kind: 'rate-limited',
      retryAfterSeconds: 30,
    });
  });
});
