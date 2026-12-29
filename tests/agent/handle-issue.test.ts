import { describe, expect, it, vi, type MockedObject } from 'vitest';
import { handleIssue } from '../../src/agent/handle-issue.js';
import type {
  HandleIssueConfig,
  HandleIssueJira,
} from '../../src/agent/models/handle-issue.model.js';
import type { JiraIssue } from '../../src/jira/models/client.model.js';
import { JiraStatus } from '../../src/jira/models/status.model.js';

const config: HandleIssueConfig = {
  BOT_ACCOUNT_ID: 'bot-1',
  TRIGGER_STATUS: JiraStatus.ToDo,
  TARGET_STATUS: JiraStatus.InProgress,
};

/** Tworzy atrapę Jiry z jednym zadaniem, która pamięta zmianę jego statusu. */
function setup(
  status: string = JiraStatus.ToDo,
  assigneeId: string | null = 'bot-1',
): MockedObject<HandleIssueJira> {
  const issue: JiraIssue = {
    id: '1',
    key: 'JAT-1',
    fields: {
      summary: 'Zadanie',
      status: { name: status },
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
    expect(await handleIssue('JAT-1', jira, config)).toEqual({
      outcome: 'handled',
      commentId: '100',
    });
    expect(jira.transitionIssueToStatus).toHaveBeenCalledWith('JAT-1', JiraStatus.InProgress);
    expect(jira.addComment).toHaveBeenCalledWith(
      'JAT-1',
      expect.stringMatching(/^Agent pobrał zadanie JAT-1 z Jiry\.\n(\S+ ){0,4}\S+\.$/),
    );
  });

  it('porównuje status bez względu na wielkość liter', async () => {
    expect(await handleIssue('JAT-1', setup('DO ZROBIENIA'), config)).toMatchObject({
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
    expect(await handleIssue('JAT-1', jira, config)).toEqual({ outcome: 'skipped', reason });
    expect(jira.transitionIssueToStatus).not.toHaveBeenCalled();
    expect(jira.addComment).not.toHaveBeenCalled();
  });

  it('przy drugim wywołaniu nie powtarza akcji', async () => {
    const jira: MockedObject<HandleIssueJira> = setup();
    await handleIssue('JAT-1', jira, config);
    expect(await handleIssue('JAT-1', jira, config)).toEqual({
      outcome: 'skipped',
      reason: 'not-in-trigger-status',
    });
    expect(jira.addComment).toHaveBeenCalledTimes(1);
  });

  it('nie dodaje komentarza, gdy zmiana statusu się nie powiedzie', async () => {
    const jira: MockedObject<HandleIssueJira> = setup();
    jira.transitionIssueToStatus.mockRejectedValueOnce(new Error('brak przejścia'));
    await expect(handleIssue('JAT-1', jira, config)).rejects.toThrow('brak przejścia');
    expect(jira.addComment).not.toHaveBeenCalled();
  });
});
