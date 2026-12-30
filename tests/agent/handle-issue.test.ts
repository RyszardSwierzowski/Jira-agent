import { describe, expect, it, vi, type Mock, type MockedObject } from 'vitest';
import { handleIssue } from '../../src/agent/handle-issue.js';
import type {
  CommentWriter,
  HandleIssueConfig,
  HandleIssueJira,
  HandleIssueResult,
} from '../../src/models/agent/handle-issue.model.js';
import type { JiraIssue } from '../../src/models/jira/client.model.js';
import { IssueType } from '../../src/models/jira/issue-type.model.js';
import { JiraStatus } from '../../src/models/jira/status.model.js';

const config: HandleIssueConfig = {
  BOT_ACCOUNT_ID: 'bot-1',
  TRIGGER_STATUS: JiraStatus.ToDo,
  TARGET_STATUS: JiraStatus.InReview,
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
    getIssue: vi.fn<HandleIssueJira['getIssue']>(async () => structuredClone(issue)),
    addComment: vi.fn<HandleIssueJira['addComment']>(async () => ({ id: '100' })),
    transitionIssueToStatus: vi.fn<HandleIssueJira['transitionIssueToStatus']>(
      async (_key, statusName) => {
        issue.fields.status = { name: statusName };
      },
    ),
  };
}

describe('handleIssue', () => {
  it('wykonuje kroki w kolejności: W toku, Claude, komentarz, status docelowy', async () => {
    const jira: MockedObject<HandleIssueJira> = setup();
    const writer: Mock<CommentWriter> = vi.fn<CommentWriter>(async () => 'Tekst');
    await handleIssue('JAT-1', jira, config, writer);
    expect(jira.transitionIssueToStatus.mock.calls).toEqual([
      ['JAT-1', JiraStatus.InProgress],
      ['JAT-1', JiraStatus.InReview],
    ]);
    // Claude dostaje zadanie odczytane już po zmianie statusu.
    expect(writer.mock.calls[0]![0].fields.status?.name).toBe(JiraStatus.InProgress);
    const [toInProgress, toTarget] = jira.transitionIssueToStatus.mock.invocationCallOrder;
    const order: (number | undefined)[] = [
      toInProgress,
      writer.mock.invocationCallOrder[0],
      jira.addComment.mock.invocationCallOrder[0],
      toTarget,
    ];
    expect(order).toEqual([...order].sort((a, b) => a! - b!));
  });

  it('zmienia status i dodaje komentarz', async () => {
    const jira: MockedObject<HandleIssueJira> = setup();
    expect(await handleIssue('JAT-1', jira, config, writeComment)).toEqual({
      outcome: 'handled',
      commentId: '100',
    });
    expect(jira.transitionIssueToStatus).toHaveBeenLastCalledWith('JAT-1', JiraStatus.InReview);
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

  it('nie uruchamia Claude, gdy zmiana na „W toku” się nie powiedzie', async () => {
    const jira: MockedObject<HandleIssueJira> = setup();
    const writer: Mock<CommentWriter> = vi.fn<CommentWriter>();
    jira.transitionIssueToStatus.mockRejectedValueOnce(new Error('brak przejścia'));
    await expect(handleIssue('JAT-1', jira, config, writer)).rejects.toThrow('brak przejścia');
    expect(writer).not.toHaveBeenCalled();
    expect(jira.addComment).not.toHaveBeenCalled();
  });

  it('nie uruchamia Claude, gdy Jira nie potwierdzi statusu „W toku”', async () => {
    const jira: MockedObject<HandleIssueJira> = setup();
    const writer: Mock<CommentWriter> = vi.fn<CommentWriter>();
    jira.transitionIssueToStatus.mockResolvedValueOnce(undefined); // status się nie zmienia
    await expect(handleIssue('JAT-1', jira, config, writer)).rejects.toThrow(
      /nie rozpoczęto pracy/,
    );
    expect(writer).not.toHaveBeenCalled();
    expect(jira.addComment).not.toHaveBeenCalled();
  });

  it('po błędzie Claude zostawia zadanie w „W toku” bez komentarza', async () => {
    const jira: MockedObject<HandleIssueJira> = setup();
    const failing: CommentWriter = async () => {
      throw new Error('limit Claude');
    };
    await expect(handleIssue('JAT-1', jira, config, failing)).rejects.toThrow('limit Claude');
    expect(jira.transitionIssueToStatus.mock.calls).toEqual([['JAT-1', JiraStatus.InProgress]]);
    expect(jira.addComment).not.toHaveBeenCalled();
  });

  it('loguje id komentarza, także gdy nie uda się zmiana na status docelowy', async () => {
    const jira: MockedObject<HandleIssueJira> = setup();
    const log: Mock<(message: string) => void> = vi.fn<(message: string) => void>();
    const failing: CommentWriter = async () => {
      jira.transitionIssueToStatus.mockRejectedValueOnce(new Error('brak przejścia'));
      return 'Tekst';
    };
    await expect(handleIssue('JAT-1', jira, config, failing, log)).rejects.toThrow(
      'brak przejścia',
    );
    expect(log.mock.calls).toEqual([['JAT-1: dodano komentarz, id=100']]);
  });

  it('nie przenosi do statusu docelowego, gdy nie uda się dodać komentarza', async () => {
    const jira: MockedObject<HandleIssueJira> = setup();
    jira.addComment.mockRejectedValueOnce(new Error('błąd zapisu'));
    await expect(handleIssue('JAT-1', jira, config, writeComment)).rejects.toThrow('błąd zapisu');
    expect(jira.transitionIssueToStatus.mock.calls).toEqual([['JAT-1', JiraStatus.InProgress]]);
  });
});
