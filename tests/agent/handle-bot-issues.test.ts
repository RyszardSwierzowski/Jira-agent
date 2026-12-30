import { describe, expect, it, vi, type Mock, type MockedObject } from 'vitest';
import { handleBotIssues } from '../../src/agent/handle-bot-issues.js';
import type {
  HandleBotIssuesConfig,
  HandleBotIssuesJira,
} from '../../src/models/agent/handle-bot-issues.model.js';
import type { JiraIssue } from '../../src/models/jira/client.model.js';
import { IssueType } from '../../src/models/jira/issue-type.model.js';
import { JiraStatus } from '../../src/models/jira/status.model.js';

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

/** Tworzy atrapę Jiry z zadaniami o podanych kluczach, która pamięta zmiany ich statusów. */
function setup(...keys: string[]): MockedObject<HandleBotIssuesJira> {
  const issues: Map<string, JiraIssue> = new Map(keys.map((key) => [key, botIssue(key)]));
  return {
    getStatuses: vi.fn<HandleBotIssuesJira['getStatuses']>(async () => [
      { id: '10000', name: JiraStatus.ToDo },
    ]),
    searchIssues: vi.fn<HandleBotIssuesJira['searchIssues']>(async () => [...issues.values()]),
    getIssue: vi.fn<HandleBotIssuesJira['getIssue']>(async (key) =>
      structuredClone(issues.get(key)!),
    ),
    transitionIssueToStatus: vi.fn<HandleBotIssuesJira['transitionIssueToStatus']>(
      async (key, status) => {
        issues.get(key)!.fields.status = { name: status };
      },
    ),
    addComment: vi.fn<HandleBotIssuesJira['addComment']>(async () => ({ id: '100' })),
  };
}

describe('handleBotIssues', () => {
  it('przenosi do weryfikacji i komentuje każde zadanie', async () => {
    const jira: MockedObject<HandleBotIssuesJira> = setup('JAT-1', 'JAT-2');
    expect(
      await handleBotIssues(jira, config, async (issue) => `Do ${issue.key}`, vi.fn()),
    ).toEqual([
      { key: 'JAT-1', outcome: 'handled', commentId: '100' },
      { key: 'JAT-2', outcome: 'handled', commentId: '100' },
    ]);
    expect(jira.transitionIssueToStatus.mock.calls).toEqual([
      ['JAT-1', JiraStatus.InProgress],
      ['JAT-1', JiraStatus.InReview],
      ['JAT-2', JiraStatus.InProgress],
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
    expect(await handleBotIssues(jira, config, async () => 'Tekst', vi.fn())).toEqual([
      { key: 'JAT-1', outcome: 'failed', error },
      { key: 'JAT-2', outcome: 'handled', commentId: '100' },
    ]);
  });

  it('przy pustej liście wypisuje zero zadań i nic nie robi', async () => {
    const log: Mock<(message: string) => void> = vi.fn<(message: string) => void>();
    expect(await handleBotIssues(setup(), config, async () => 'Tekst', log)).toEqual([]);
    expect(log.mock.calls).toEqual([['Zadania bota (TASK, SUBTASK) w statusie "Do zrobienia": 0']]);
  });

  it('loguje postęp na bieżąco, a nie dopiero na końcu', async () => {
    const events: string[] = [];
    await handleBotIssues(
      setup('JAT-1', 'JAT-2'),
      config,
      async (issue) => {
        events.push(`Claude ${issue.key}`);
        return 'Tekst';
      },
      (message) => events.push(message),
    );
    expect(events.slice(3)).toEqual([
      'JAT-1: rozpoczynam obsługę',
      'Claude JAT-1',
      'JAT-1: dodano komentarz, id=100',
      'JAT-1: obsłużone',
      'JAT-2: rozpoczynam obsługę',
      'Claude JAT-2',
      'JAT-2: dodano komentarz, id=100',
      'JAT-2: obsłużone',
    ]);
  });
});
