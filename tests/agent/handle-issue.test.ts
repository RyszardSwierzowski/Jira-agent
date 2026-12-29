import { describe, expect, it, vi, type MockedObject } from 'vitest';
import { handleIssue } from '../../src/agent/handle-issue.js';
import type {
  CommentWriter,
  HandleIssueConfig,
  HandleIssueJira,
  HandleIssueResult,
} from '../../src/agent/models/handle-issue.model.js';
import type { JiraIssue } from '../../src/jira/models/client.model.js';
import { IssueType } from '../../src/jira/models/issue-type.model.js';
import { JiraStatus } from '../../src/jira/models/status.model.js';

const config: HandleIssueConfig = {
  BOT_ACCOUNT_ID: 'bot-1',
  TRIGGER_STATUS: JiraStatus.ToDo,
  TARGET_STATUS: JiraStatus.InProgress,
  ISSUE_TYPES: new Set([IssueType.Task, IssueType.Subtask]),
};

const writeComment: CommentWriter = async (issue) => `Komentarz do ${issue.key}`;

/** Tworzy atrapę Jiry z jednym zadaniem, która pamięta zmianę jego statusu. */
function setup(
  status: string = JiraStatus.ToDo,
  assigneeId: string | null = 'bot-1',
  subtask: boolean = false,
): MockedObject<HandleIssueJira> {
  const issue: JiraIssue = {
    id: '1',
    key: 'JAT-1',
    fields: {
      summary: 'Zadanie',
      status: { name: status },
      issuetype: { name: subtask ? 'Subtask' : 'Zadanie', subtask },
      assignee: assigneeId ? { accountId: assigneeId, displayName: 'Ktoś' } : null,
    },
  };
  return {
    getIssue: vi.fn<HandleIssueJira['getIssue']>(async () => issue),
    addComment: vi.fn<HandleIssueJira['addComment']>(async () => ({ id: '100' })),
    transitionIssueToStatus: vi.fn<HandleIssueJira['transitionIssueToStatus']>(
      async (_key, statusName) => {
        issue.fields.status = { name: statusName };
      },
    ),
  };
}

describe('handleIssue', () => {
  it('zmienia status i dodaje komentarz', async () => {
    const jira: MockedObject<HandleIssueJira> = setup();
    expect(await handleIssue('JAT-1', jira, config, writeComment)).toEqual({
      outcome: 'handled',
      commentId: '100',
    });
    expect(jira.transitionIssueToStatus).toHaveBeenCalledWith('JAT-1', JiraStatus.InProgress);
    expect(jira.addComment).toHaveBeenCalledWith('JAT-1', 'Komentarz do JAT-1');
  });

  it('porównuje status bez względu na wielkość liter', async () => {
    expect(await handleIssue('JAT-1', setup('DO ZROBIENIA'), config, writeComment)).toMatchObject({
      outcome: 'handled',
    });
  });

  it.each([
    {
      name: 'nieprzypisane',
      status: JiraStatus.ToDo,
      assignee: null,
      reason: 'not-assigned-to-bot',
    },
    {
      name: 'innej osoby',
      status: JiraStatus.ToDo,
      assignee: 'user-2',
      reason: 'not-assigned-to-bot',
    },
    {
      name: 'w innym statusie',
      status: JiraStatus.Done,
      assignee: 'bot-1',
      reason: 'not-in-trigger-status',
    },
  ])('pomija zadanie $name', async ({ status, assignee, reason }) => {
    const jira: MockedObject<HandleIssueJira> = setup(status, assignee);
    expect(await handleIssue('JAT-1', jira, config, writeComment)).toEqual({
      outcome: 'skipped',
      reason,
    });
    expect(jira.transitionIssueToStatus).not.toHaveBeenCalled();
    expect(jira.addComment).not.toHaveBeenCalled();
  });

  it.each([
    { enabled: IssueType.Task, subtask: false, outcome: 'handled' },
    { enabled: IssueType.Task, subtask: true, outcome: 'skipped' },
    { enabled: IssueType.Subtask, subtask: true, outcome: 'handled' },
    { enabled: IssueType.Subtask, subtask: false, outcome: 'skipped' },
  ])('przy $enabled i subtask=$subtask daje $outcome', async ({ enabled, subtask, outcome }) => {
    const jira: MockedObject<HandleIssueJira> = setup(JiraStatus.ToDo, 'bot-1', subtask);
    const result: HandleIssueResult = await handleIssue(
      'JAT-1',
      jira,
      { ...config, ISSUE_TYPES: new Set([enabled]) },
      writeComment,
    );
    expect(result).toMatchObject(
      outcome === 'handled' ? { outcome } : { outcome, reason: 'issue-type-disabled' },
    );
    expect(jira.addComment).toHaveBeenCalledTimes(outcome === 'handled' ? 1 : 0);
  });

  it('przy drugim wywołaniu nie powtarza akcji', async () => {
    const jira: MockedObject<HandleIssueJira> = setup();
    await handleIssue('JAT-1', jira, config, writeComment);
    expect(await handleIssue('JAT-1', jira, config, writeComment)).toEqual({
      outcome: 'skipped',
      reason: 'not-in-trigger-status',
    });
    expect(jira.addComment).toHaveBeenCalledTimes(1);
  });

  it('nie zmienia nic w Jirze, gdy nie uda się napisać komentarza', async () => {
    const jira: MockedObject<HandleIssueJira> = setup();
    const failing: CommentWriter = async () => {
      throw new Error('limit Claude');
    };
    await expect(handleIssue('JAT-1', jira, config, failing)).rejects.toThrow('limit Claude');
    expect(jira.transitionIssueToStatus).not.toHaveBeenCalled();
    expect(jira.addComment).not.toHaveBeenCalled();
  });

  it('nie dodaje komentarza, gdy zmiana statusu się nie powiedzie', async () => {
    const jira: MockedObject<HandleIssueJira> = setup();
    jira.transitionIssueToStatus.mockRejectedValueOnce(new Error('brak przejścia'));
    await expect(handleIssue('JAT-1', jira, config, writeComment)).rejects.toThrow(
      'brak przejścia',
    );
    expect(jira.addComment).not.toHaveBeenCalled();
  });
});
