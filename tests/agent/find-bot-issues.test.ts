import { describe, expect, it, vi, type MockedObject } from 'vitest';
import { findBotIssues } from '../../src/agent/find-bot-issues.js';
import type {
  FindBotIssuesConfig,
  FindBotIssuesJira,
} from '../../src/models/agent/find-bot-issues.model.js';
import type { JiraIssue, JiraStatusInfo } from '../../src/models/jira/client.model.js';
import { IssueType } from '../../src/models/jira/issue-type.model.js';
import { JiraStatus } from '../../src/models/jira/status.model.js';

const config: FindBotIssuesConfig = {
  BOT_ACCOUNT_ID: 'bot-1',
  TRIGGER_STATUS: JiraStatus.ToDo,
  ISSUE_TYPES: new Set([IssueType.Task, IssueType.Subtask]),
};
const issue: JiraIssue = { id: '1', key: 'JAT-1', fields: { summary: 'Zadanie' } };

/** Tworzy atrapę Jiry z podanymi statusami i jednym zadaniem w wynikach wyszukiwania. */
function setup(statuses: JiraStatusInfo[]): MockedObject<FindBotIssuesJira> {
  return {
    getStatuses: vi.fn<FindBotIssuesJira['getStatuses']>(async () => statuses),
    searchIssues: vi.fn<FindBotIssuesJira['searchIssues']>(async () => [issue]),
  };
}

describe('findBotIssues', () => {
  it('szuka zadań bota po id statusu wyzwalającego', async () => {
    const jira: MockedObject<FindBotIssuesJira> = setup([
      { id: '3', name: 'W toku' },
      { id: '10000', name: 'Do zrobienia' },
    ]);
    expect(await findBotIssues(jira, config)).toEqual([issue]);
    expect(jira.searchIssues).toHaveBeenCalledWith(
      'assignee = "bot-1" AND status in (10000) ORDER BY created ASC',
    );
  });

  it.each([
    { type: IssueType.Task, clause: 'issuetype not in subTaskIssueTypes()' },
    { type: IssueType.Subtask, clause: 'issuetype in subTaskIssueTypes()' },
  ])('ogranicza wyniki do $type', async ({ type, clause }) => {
    const jira: MockedObject<FindBotIssuesJira> = setup([{ id: '10000', name: 'Do zrobienia' }]);
    await findBotIssues(jira, { ...config, ISSUE_TYPES: new Set([type]) });
    expect(jira.searchIssues).toHaveBeenCalledWith(
      `assignee = "bot-1" AND status in (10000) AND ${clause} ORDER BY created ASC`,
    );
  });

  it('uwzględnia statusy o tej samej nazwie z różnych projektów', async () => {
    const jira: MockedObject<FindBotIssuesJira> = setup([
      { id: '10000', name: 'Do zrobienia' },
      { id: '10010', name: 'DO ZROBIENIA' },
    ]);
    await findBotIssues(jira, config);
    expect(jira.searchIssues).toHaveBeenCalledWith(
      expect.stringContaining('status in (10000, 10010)'),
    );
  });

  it('zgłasza błąd zamiast pustej listy, gdy Jira nie zna statusu', async () => {
    const jira: MockedObject<FindBotIssuesJira> = setup([{ id: '10000', name: 'To Do' }]);
    await expect(findBotIssues(jira, config)).rejects.toThrow('Do zrobienia');
    expect(jira.searchIssues).not.toHaveBeenCalled();
  });
});
