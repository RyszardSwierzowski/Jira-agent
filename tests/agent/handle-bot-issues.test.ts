import { describe, expect, it, vi, type MockedObject } from 'vitest';
import { handleBotIssues } from '../../src/agent/handle-bot-issues.js';
import type {
  HandleBotIssuesConfig,
  HandleBotIssuesJira,
} from '../../src/agent/models/handle-bot-issues.model.js';
import type { JiraIssue } from '../../src/jira/models/client.model.js';
import { IssueType } from '../../src/jira/models/issue-type.model.js';
import { JiraStatus } from '../../src/jira/models/status.model.js';

const config: HandleBotIssuesConfig = {
  BOT_ACCOUNT_ID: 'bot-1',
  TRIGGER_STATUS: JiraStatus.ToDo,
  TARGET_STATUS: JiraStatus.InReview,
  ISSUE_TYPES: new Set([IssueType.Task, IssueType.Subtask]),
};

/** Tworzy zadanie bota w statusie wyzwalającym. */
function botIssue(key: string): JiraIssue {
  return {
    id: key,
    key,
    fields: {
      status: { name: JiraStatus.ToDo },
      assignee: { accountId: 'bot-1', displayName: 'Bot' },
    },
  };
}

/** Tworzy atrapę Jiry, która zwraca zadania o podanych kluczach. */
function setup(...keys: string[]): MockedObject<HandleBotIssuesJira> {
  return {
    getStatuses: vi.fn<HandleBotIssuesJira['getStatuses']>(async () => [
      { id: '10000', name: JiraStatus.ToDo },
    ]),
    searchIssues: vi.fn<HandleBotIssuesJira['searchIssues']>(async () => keys.map(botIssue)),
    getIssue: vi.fn<HandleBotIssuesJira['getIssue']>(async (key) => botIssue(key)),
    transitionIssueToStatus: vi.fn<HandleBotIssuesJira['transitionIssueToStatus']>(async () => {}),
    addComment: vi.fn<HandleBotIssuesJira['addComment']>(async () => ({ id: '100' })),
  };
}

describe('handleBotIssues', () => {
  it('przenosi do weryfikacji i komentuje każde zadanie', async () => {
    const jira: MockedObject<HandleBotIssuesJira> = setup('JAT-1', 'JAT-2');
    expect(await handleBotIssues(jira, config, async (issue) => `Do ${issue.key}`)).toEqual([
      { key: 'JAT-1', outcome: 'handled', commentId: '100' },
      { key: 'JAT-2', outcome: 'handled', commentId: '100' },
    ]);
    expect(jira.transitionIssueToStatus.mock.calls).toEqual([
      ['JAT-1', JiraStatus.InReview],
      ['JAT-2', JiraStatus.InReview],
    ]);
    expect(jira.addComment.mock.calls).toEqual([
      ['JAT-1', 'Do JAT-1'],
      ['JAT-2', 'Do JAT-2'],
    ]);
  });

  it('po błędzie jednego zadania obsługuje następne', async () => {
    const error: Error = new Error('brak przejścia');
    const jira: MockedObject<HandleBotIssuesJira> = setup('JAT-1', 'JAT-2');
    jira.transitionIssueToStatus.mockRejectedValueOnce(error);
    expect(await handleBotIssues(jira, config, async () => 'Tekst')).toEqual([
      { key: 'JAT-1', outcome: 'failed', error },
      { key: 'JAT-2', outcome: 'handled', commentId: '100' },
    ]);
  });

  it('przy pustej liście nic nie robi', async () => {
    expect(await handleBotIssues(setup(), config, async () => 'Tekst')).toEqual([]);
  });
});
