import { describe, expect, it, vi, type Mock } from 'vitest';
import { writeComment } from '../../src/agent/write-comment.js';
import {
  ClaudeEffort,
  ClaudeModel,
  type ClaudeConfig,
} from '../../src/claude/models/claude.model.js';
import type { CommandRunner } from '../../src/claude/models/command.model.js';
import type { JiraIssue } from '../../src/jira/models/client.model.js';

const config: ClaudeConfig = { CLAUDE_MODEL: ClaudeModel.Opus, CLAUDE_EFFORT: ClaudeEffort.Low };
const issue: JiraIssue = { id: '1', key: 'JAT-1', fields: { summary: 'Tytuł zadania' } };

/** Tworzy atrapę Claude CLI z podanymi statystykami oraz atrapę logu. */
function setup(stats: object = {}): {
  run: Mock<CommandRunner>;
  log: Mock<(message: string) => void>;
} {
  const stdout: string = JSON.stringify({
    is_error: false,
    result: 'Odebrano zadanie.',
    modelUsage: { 'claude-opus-5-6': {} },
    ...stats,
  });
  return {
    run: vi.fn<CommandRunner>(async () => ({ code: 0, stdout, stderr: '' })),
    log: vi.fn<(message: string) => void>(),
  };
}

describe('writeComment', () => {
  it('podpisuje odpowiedź Claude modelem i effortem', async () => {
    const { run, log } = setup();
    expect(await writeComment(issue, config, run, log)).toBe(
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
    const { run, log } = setup(stats);
    await writeComment(issue, config, run, log);
    expect(log.mock.calls).toEqual([
      [
        'JAT-1: odpowiedź Claude:\nOdebrano zadanie.\n' +
          `[model: claude-opus-5-6, effort: low, ${expected}]`,
      ],
    ]);
  });
});
