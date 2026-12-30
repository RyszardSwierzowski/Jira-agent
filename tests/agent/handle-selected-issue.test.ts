import { describe, expect, it, vi, type Mock, type MockedObject } from 'vitest';
import { handleSelectedIssue } from '../../src/agent/handle-selected-issue.js';
import type {
  HandleSelectedIssueConfig,
  HandleSelectedIssueJira,
  HandleSelectedIssueOptions,
} from '../../src/models/agent/handle-selected-issue.model.js';
import { struckTextWithReplyToAdf } from '../../src/jira/adf.js';
import { IssueType } from '../../src/models/jira/issue-type.model.js';
import { JiraStatus } from '../../src/models/jira/status.model.js';

const START: string = 'Agent rozpoczyna pracę nad zadaniem.';
const END: string = 'Agent zakończył pracę nad zadaniem.';
const config: HandleSelectedIssueConfig = {
  ISSUE_TYPES: new Set([IssueType.Task, IssueType.Subtask]),
};

/** Tworzy atrapę Jiry, w której kolejne komentarze mają id 100, 101…, i zapis kolejności kroków. */
function setup(
  status: string = JiraStatus.ToDo,
  assignee: string | null = 'user-2',
): {
  jira: MockedObject<HandleSelectedIssueJira>;
  events: string[];
  options: HandleSelectedIssueOptions;
} {
  const events: string[] = [];
  let nextId: number = 100;
  return {
    events,
    options: { wait: async (ms) => events.push(`czekaj ${ms}`), log: vi.fn() },
    jira: {
      getIssue: vi.fn<HandleSelectedIssueJira['getIssue']>(async (key) => ({
        id: '1',
        key,
        fields: {
          summary: 'Zadanie',
          status: { name: status },
          issuetype: { name: 'Zadanie', subtask: false },
          assignee: assignee ? { accountId: assignee, displayName: 'Ktoś' } : null,
        },
      })),
      addComment: vi.fn<HandleSelectedIssueJira['addComment']>(async (_key, text) => {
        events.push(`dodaj: ${text}`);
        return { id: String(nextId++) };
      }),
      updateComment: vi.fn<HandleSelectedIssueJira['updateComment']>(async (_key, id) => {
        events.push(`edytuj ${id}`);
        return { id };
      }),
    },
  };
}

describe('handleSelectedIssue', () => {
  it('dodaje komentarz, czeka 10 s, dopisuje żart i dodaje komentarz o zakończeniu', async () => {
    const { jira, events, options } = setup();
    const result: unknown = await handleSelectedIssue(
      'JAT-1',
      jira,
      config,
      async (key) => {
        events.push(`żart ${key}`);
        return 'Suchar.';
      },
      options,
    );
    expect(events).toEqual([
      `dodaj: ${START}`,
      'czekaj 10000',
      'żart JAT-1',
      'edytuj 100',
      `dodaj: ${END}`,
    ]);
    expect(jira.updateComment).toHaveBeenCalledWith(
      'JAT-1',
      '100',
      struckTextWithReplyToAdf(START, 'Suchar.'),
    );
    expect(result).toEqual({ outcome: 'handled', commentId: '101' });
  });

  it('loguje id każdego dodanego i zmienionego komentarza', async () => {
    const { jira, options } = setup();
    const log: Mock<(message: string) => void> = vi.fn<(message: string) => void>();
    await handleSelectedIssue('JAT-1', jira, config, async () => 'Żart', { ...options, log });
    expect(log.mock.calls.slice(1)).toEqual([
      ['JAT-1: dodano komentarz o rozpoczęciu, id=100; czekam 10 s'],
      ['JAT-1: zmieniono komentarz o rozpoczęciu, id=100'],
      ['JAT-1: dodano komentarz o zakończeniu, id=101'],
    ]);
  });

  it.each([
    { status: JiraStatus.InProgress, assignee: null },
    { status: JiraStatus.Done, assignee: 'user-2' },
    { status: JiraStatus.InReview, assignee: 'bot-1' },
  ])('obsługuje zadanie w "$status" przypisane do $assignee', async ({ status, assignee }) => {
    const { jira, options } = setup(status, assignee);
    expect(
      await handleSelectedIssue('JAT-1', jira, config, async () => 'Żart', options),
    ).toMatchObject({ outcome: 'handled' });
  });

  it('pomija rodzaj zadania wyłączony w ISSUE_TYPES', async () => {
    const { jira, events, options } = setup();
    const subtasks: HandleSelectedIssueConfig = { ISSUE_TYPES: new Set([IssueType.Subtask]) };
    expect(await handleSelectedIssue('JAT-1', jira, subtasks, async () => 'Żart', options)).toEqual(
      { outcome: 'skipped', reason: 'issue-type-disabled' },
    );
    expect(events).toEqual([]);
  });

  it('po błędzie Claude nie zmienia komentarza i nie zgłasza zakończenia', async () => {
    const { jira, events, options } = setup();
    await expect(
      handleSelectedIssue(
        'JAT-1',
        jira,
        config,
        async () => {
          throw new Error('limit Claude');
        },
        options,
      ),
    ).rejects.toThrow('limit Claude');
    expect(events).toEqual([`dodaj: ${START}`, 'czekaj 10000']);
  });
});
