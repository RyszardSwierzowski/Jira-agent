import { describe, expect, it } from 'vitest';
import { formatIssue } from '../../src/agent/format-issue.js';
import type { JiraIssue } from '../../src/models/jira/client.model.js';

describe('formatIssue', () => {
  it.each([
    { assignee: { accountId: 'bot-1', displayName: 'Bot' }, expected: 'Bot' },
    { assignee: null, expected: 'nieprzypisane' },
  ])('wypisuje klucz, tytuł, status i konto: $expected', ({ assignee, expected }) => {
    const fields: JiraIssue['fields'] = {
      summary: 'Zadanie',
      status: { name: 'Do zrobienia' },
      assignee,
    };
    expect(formatIssue({ id: '1', key: 'JAT-1', fields })).toBe(
      `JAT-1  Zadanie  [Do zrobienia]  -> ${expected}`,
    );
  });
});
