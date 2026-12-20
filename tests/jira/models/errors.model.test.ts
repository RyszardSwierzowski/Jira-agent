import { describe, expect, it } from 'vitest';
import { JiraApiError } from '../../../src/jira/models/errors.model.js';

describe('JiraApiError', () => {
  it('przechowuje status, rodzaj i Retry-After', () => {
    const error: JiraApiError = new JiraApiError('limit', 429, 'rate-limited', 30);
    expect(error).toBeInstanceOf(Error);
    expect(error).toMatchObject({
      name: 'JiraApiError',
      message: 'limit',
      status: 429,
      kind: 'rate-limited',
      retryAfterSeconds: 30,
    });
  });
});
