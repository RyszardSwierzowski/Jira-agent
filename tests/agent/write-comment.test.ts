import { expect, it, vi, type Mock } from 'vitest';
import { writeComment } from '../../src/agent/write-comment.js';
import { ClaudeEffort } from '../../src/claude/models/claude.model.js';
import type { CommandRunner } from '../../src/claude/models/command.model.js';

it('writeComment podpisuje odpowiedź Claude modelem i effortem', async () => {
  const stdout: string = JSON.stringify({
    is_error: false,
    result: 'Odebrano zadanie.',
    modelUsage: { 'claude-opus-5-6': {} },
  });
  const run: Mock<CommandRunner> = vi.fn<CommandRunner>(async () => ({
    code: 0,
    stdout,
    stderr: '',
  }));
  const comment: string = await writeComment(
    { id: '1', key: 'JAT-1', fields: { summary: 'Tytuł zadania' } },
    { CLAUDE_MODEL: 'opus', CLAUDE_EFFORT: ClaudeEffort.Low },
    run,
  );
  expect(comment).toBe('Odebrano zadanie.\n\nModel: claude-opus-5-6, effort: low');
  expect(run.mock.calls[0]![1]).toContain('{"klucz":"JAT-1","tytul":"Tytuł zadania"}');
});
