import { describe, expect, it, vi, type Mock, type MockedObject } from 'vitest';
import {
  describeAnswer,
  describeError,
  findBotIssues,
  formatIssue,
  handleBotIssues,
  handleIssue,
  handleSelectedIssue,
  logResult,
  parseIssueKey,
  validateAccountId,
  writeComment,
  writeJoke,
} from '../../src/agent/agent-service.js';
import { struckTextWithReplyToAdf } from '../../src/jira/adf.js';
import type {
  BotIssueResult,
  CommentWriter,
  FindBotIssuesConfig,
  FindBotIssuesJira,
  HandleBotIssuesConfig,
  HandleBotIssuesJira,
  HandleIssueConfig,
  HandleIssueJira,
  HandleIssueResult,
  HandleSelectedIssueConfig,
  HandleSelectedIssueJira,
  HandleSelectedIssueOptions,
} from '../../src/models/agent/agent-service.model.js';
import {
  ClaudeEffort,
  ClaudeModel,
  type ClaudeConfig,
} from '../../src/models/claude/claude.model.js';
import type { CommandRunner } from '../../src/models/claude/command.model.js';
import type { JiraIssue, JiraStatusInfo } from '../../src/models/jira/client.model.js';
import { JiraApiError } from '../../src/models/jira/errors.model.js';
import { HttpStatus } from '../../src/models/jira/http.model.js';
import { IssueType } from '../../src/models/jira/issue-type.model.js';
import { JiraStatus } from '../../src/models/jira/status.model.js';
import type { Logger } from '../../src/models/utils/utils.model.js';
import { createFakeLogger } from '../utils/fixtures/fake-logger.js';

describe('parseIssueKey', () => {
  it.each([undefined, '', '  '])('brak numeru (%j) daje undefined', (value) => {
    expect(parseIssueKey(value)).toBeUndefined();
  });

  it.each([
    ['KAN-4', 'KAN-4'],
    [' kan-12 ', 'KAN-12'],
  ])('przyjmuje %j jako %s', (value, expected) => {
    expect(parseIssueKey(value)).toBe(expected);
  });

  it.each(['KAN', '4', 'KAN-0', 'KAN-4 KAN-5', 'KAN-4/../x', '{{issue.key}}'])(
    'odrzuca %j',
    (value) => {
      expect(() => parseIssueKey(value)).toThrow(/Niepoprawny numer zadania/);
    },
  );
});

describe('validateAccountId', () => {
  it('przepuszcza token należący do konta bota', () => {
    expect(() => validateAccountId('bot-1', 'bot-1')).not.toThrow();
  });

  it('zgłasza oba konta, gdy token należy do kogoś innego', () => {
    expect(() => validateAccountId('inne-konto', 'bot-1')).toThrow(
      'BOT_ACCOUNT_ID z .env (bot-1) nie zgadza się z kontem tokenu (inne-konto)',
    );
  });
});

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
    expect(formatIssue({ key: 'JAT-1', fields })).toBe(
      `JAT-1  Zadanie  [Do zrobienia]  -> ${expected}`,
    );
  });
});

describe('describeAnswer', () => {
  const config: ClaudeConfig = { CLAUDE_MODEL: ClaudeModel.Haiku, CLAUDE_EFFORT: ClaudeEffort.Low };

  it.each([
    { stats: { durationMs: 1234, costUsd: 0.0058 }, expected: 'czas: 1.2 s, szac. koszt: $0.0058' },
    { stats: {}, expected: 'czas: ? s, szac. koszt: $?' },
  ])('opisuje odpowiedź: $expected', ({ stats, expected }) => {
    expect(describeAnswer({ text: 'Tekst', model: 'model-x', ...stats }, config)).toBe(
      `odpowiedź Claude:\nTekst\n[model: model-x, effort: low, ${expected}]`,
    );
  });
});

describe('describeError', () => {
  it('dla błędu Jiry podaje rodzaj i czas oczekiwania', () => {
    const error: JiraApiError = new JiraApiError(
      'limit',
      HttpStatus.TooManyRequests,
      'rate-limited',
      30,
    );
    expect(describeError(error)).toBe('Błąd Jiry [rate-limited]: limit (spróbuj za 30 s)');
  });

  it('dla innych błędów podaje treść', () => {
    expect(describeError(new Error('brak'))).toBe('brak');
    expect(describeError('tekst')).toBe('tekst');
  });
});

describe('logResult', () => {
  it.each<{ result: BotIssueResult; expected: string }>([
    {
      result: { key: 'JAT-1', outcome: 'handled', commentId: '100' },
      expected: 'info JAT-1: obsłużone',
    },
    {
      result: { key: 'JAT-1', outcome: 'skipped', reason: 'not-in-trigger-status' },
      expected: 'warn JAT-1: pominięte (not-in-trigger-status)',
    },
    {
      result: { key: 'JAT-1', outcome: 'failed', error: new Error('brak przejścia') },
      expected: 'error JAT-1: błąd: brak przejścia',
    },
  ])('loguje wynik: $expected', ({ result, expected }) => {
    const entries: string[] = [];
    logResult(result, createFakeLogger(entries));
    expect(entries).toEqual([expected]);
  });
});

describe('findBotIssues', () => {
  const config: FindBotIssuesConfig = {
    BOT_ACCOUNT_ID: 'bot-1',
    TRIGGER_STATUS: JiraStatus.ToDo,
    ISSUE_TYPES: new Set([IssueType.Task, IssueType.Subtask]),
  };
  const issue: JiraIssue = { key: 'JAT-1', fields: { summary: 'Zadanie' } };

  /** Tworzy atrapę Jiry z podanymi statusami i jednym zadaniem w wynikach wyszukiwania. */
  function setup(statuses: JiraStatusInfo[]): MockedObject<FindBotIssuesJira> {
    return {
      getStatuses: vi.fn<FindBotIssuesJira['getStatuses']>(async () => statuses),
      searchIssues: vi.fn<FindBotIssuesJira['searchIssues']>(async () => [issue]),
    };
  }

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

describe('writeComment', () => {
  const config: ClaudeConfig = { CLAUDE_MODEL: ClaudeModel.Opus, CLAUDE_EFFORT: ClaudeEffort.Low };
  const issue: JiraIssue = { key: 'JAT-1', fields: { summary: 'Tytuł zadania' } };

  /** Tworzy atrapę Claude CLI z podanymi statystykami oraz atrapę logu. */
  function setup(stats: object = {}): {
    run: Mock<CommandRunner>;
    logger: Logger;
    entries: string[];
  } {
    const entries: string[] = [];
    const stdout: string = JSON.stringify({
      is_error: false,
      result: 'Odebrano zadanie.',
      modelUsage: { 'claude-opus-5-6': {} },
      ...stats,
    });
    return {
      run: vi.fn<CommandRunner>(async () => ({ code: 0, stdout, stderr: '' })),
      logger: createFakeLogger(entries),
      entries,
    };
  }

  it('podpisuje odpowiedź Claude modelem i effortem', async () => {
    const { run, logger } = setup();
    expect(await writeComment(issue, config, run, logger)).toBe(
      'Odebrano zadanie.\n\nModel: claude-opus-5-6, effort: low',
    );
    expect(run.mock.calls[0]![1]).toContain('{"klucz":"JAT-1","tytul":"Tytuł zadania"}');
  });

  it.each([
    {
      name: 'ze statystykami',
      stats: { duration_ms: 1234, total_cost_usd: 0.0058 },
      expected: 'czas: 1.2 s, szac. koszt: $0.0058',
    },
    { name: 'bez statystyk', stats: {}, expected: 'czas: ? s, szac. koszt: $?' },
  ])('loguje odpowiedź $name', async ({ stats, expected }) => {
    const { run, logger, entries } = setup(stats);
    await writeComment(issue, config, run, logger);
    expect(entries).toEqual([
      'info JAT-1: odpowiedź Claude:\nOdebrano zadanie.\n' +
        `[model: claude-opus-5-6, effort: low, ${expected}]`,
    ]);
  });
});

describe('writeJoke', () => {
  const config: ClaudeConfig = { CLAUDE_MODEL: ClaudeModel.Haiku, CLAUDE_EFFORT: ClaudeEffort.Low };
  const TOO_LONG: string = Array(21).fill('słowo').join(' ');

  /** Tworzy atrapę Claude CLI, która zwraca kolejno podane odpowiedzi, a potem stale ostatnią. */
  function setup(...answers: string[]): Mock<CommandRunner> {
    const run: Mock<CommandRunner> = vi.fn<CommandRunner>();
    for (const [index, result] of answers.entries()) {
      const output: { code: number; stdout: string; stderr: string } = {
        code: 0,
        stdout: JSON.stringify({ is_error: false, result }),
        stderr: '',
      };
      if (index === answers.length - 1) run.mockResolvedValue(output);
      else run.mockResolvedValueOnce(output);
    }
    return run;
  }

  it('zwraca sam żart i loguje odpowiedź', async () => {
    const run: Mock<CommandRunner> = setup('Żart.');
    const entries: string[] = [];
    expect(await writeJoke('JAT-1', config, run, createFakeLogger(entries))).toBe('Żart.');
    expect(entries[0]).toContain('info JAT-1: odpowiedź Claude:\nŻart.');
  });

  it('przyjmuje 20 wyrazów i nie liczy myślnika', async () => {
    const joke: string = `${Array(19).fill('słowo').join(' ')} – koniec`;
    const run: Mock<CommandRunner> = setup(joke);
    expect(await writeJoke('JAT-1', config, run, createFakeLogger())).toBe(joke);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('za długi żart odrzuca i prosi o nowy', async () => {
    const run: Mock<CommandRunner> = setup(TOO_LONG, 'Krótki.');
    const entries: string[] = [];
    expect(await writeJoke('JAT-1', config, run, createFakeLogger(entries))).toBe('Krótki.');
    expect(entries[1]).toBe('warn JAT-1: żart ma 21 wyrazów (limit 20), próba 1/3');
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('po trzech za długich żartach rzuca błąd', async () => {
    const run: Mock<CommandRunner> = setup(TOO_LONG);
    await expect(writeJoke('JAT-1', config, run, createFakeLogger())).rejects.toThrow(
      /do 20 wyrazów/,
    );
    expect(run).toHaveBeenCalledTimes(3);
  });
});

describe('handleIssue', () => {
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
      key: 'JAT-1',
      fields: {
        summary: 'Zadanie',
        status: { name: status },
        issuetype: { subtask },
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
    const entries: string[] = [];
    const failing: CommentWriter = async () => {
      jira.transitionIssueToStatus.mockRejectedValueOnce(new Error('brak przejścia'));
      return 'Tekst';
    };
    await expect(
      handleIssue('JAT-1', jira, config, failing, createFakeLogger(entries)),
    ).rejects.toThrow('brak przejścia');
    expect(entries).toEqual(['info JAT-1: dodano komentarz, id=100']);
  });

  it('nie przenosi do statusu docelowego, gdy nie uda się dodać komentarza', async () => {
    const jira: MockedObject<HandleIssueJira> = setup();
    jira.addComment.mockRejectedValueOnce(new Error('błąd zapisu'));
    await expect(handleIssue('JAT-1', jira, config, writeComment)).rejects.toThrow('błąd zapisu');
    expect(jira.transitionIssueToStatus.mock.calls).toEqual([['JAT-1', JiraStatus.InProgress]]);
  });
});

describe('handleBotIssues', () => {
  const config: HandleBotIssuesConfig = {
    BOT_ACCOUNT_ID: 'bot-1',
    TRIGGER_STATUS: JiraStatus.ToDo,
    TARGET_STATUS: JiraStatus.InReview,
    ISSUE_TYPES: new Set([IssueType.Task, IssueType.Subtask]),
  };

  /** Tworzy zadanie bota w statusie wyzwalającym. */
  function botIssue(key: string): JiraIssue {
    return {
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

  it('przenosi do weryfikacji i komentuje każde zadanie', async () => {
    const jira: MockedObject<HandleBotIssuesJira> = setup('JAT-1', 'JAT-2');
    expect(
      await handleBotIssues(jira, config, async (issue) => `Do ${issue.key}`, createFakeLogger()),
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
    const entries: string[] = [];
    const logger: Logger = createFakeLogger(entries);
    expect(await handleBotIssues(jira, config, async () => 'Tekst', logger)).toEqual([
      { key: 'JAT-1', outcome: 'failed', error },
      { key: 'JAT-2', outcome: 'handled', commentId: '100' },
    ]);
    expect(entries).toContain('error JAT-1: błąd: brak przejścia');
  });

  it('przy pustej liście wypisuje zero zadań i nic nie robi', async () => {
    const entries: string[] = [];
    const logger: Logger = createFakeLogger(entries);
    expect(await handleBotIssues(setup(), config, async () => 'Tekst', logger)).toEqual([]);
    expect(entries).toEqual(['info Zadania bota (TASK, SUBTASK) w statusie "Do zrobienia": 0']);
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
      createFakeLogger(events),
    );
    expect(events.slice(3)).toEqual([
      'info JAT-1: rozpoczynam obsługę',
      'Claude JAT-1',
      'info JAT-1: dodano komentarz, id=100',
      'info JAT-1: obsłużone',
      'info JAT-2: rozpoczynam obsługę',
      'Claude JAT-2',
      'info JAT-2: dodano komentarz, id=100',
      'info JAT-2: obsłużone',
    ]);
  });
});

describe('handleSelectedIssue', () => {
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
      options: { wait: async (ms) => events.push(`czekaj ${ms}`), logger: createFakeLogger() },
      jira: {
        getIssue: vi.fn<HandleSelectedIssueJira['getIssue']>(async (key) => ({
          key,
          fields: {
            summary: 'Zadanie',
            status: { name: status },
            issuetype: { subtask: false },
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
    const entries: string[] = [];
    const logger: Logger = createFakeLogger(entries);
    await handleSelectedIssue('JAT-1', jira, config, async () => 'Żart', { ...options, logger });
    expect(entries.slice(1)).toEqual([
      'info JAT-1: dodano komentarz o rozpoczęciu, id=100; czekam 10 s',
      'info JAT-1: zmieniono komentarz o rozpoczęciu, id=100',
      'info JAT-1: dodano komentarz o zakończeniu, id=101',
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
