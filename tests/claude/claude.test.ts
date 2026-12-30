import { describe, expect, it, vi, type Mock } from 'vitest';
import { askClaude } from '../../src/claude/claude.js';
import {
  ClaudeEffort,
  ClaudeModel,
  type ClaudeConfig,
} from '../../src/claude/models/claude.model.js';
import type { CommandResult, CommandRunner } from '../../src/claude/models/command.model.js';

const config: ClaudeConfig = { CLAUDE_MODEL: ClaudeModel.Opus, CLAUDE_EFFORT: ClaudeEffort.High };

/** Tworzy atrapę uruchamiania poleceń, która zwraca podany wynik (domyślnie poprawną odpowiedź CLI). */
function setup(result: Partial<CommandResult> = {}): Mock<CommandRunner> {
  const stdout: string = JSON.stringify({
    is_error: false,
    result: ' Gotowe. ',
    modelUsage: { 'claude-opus-5-6': {} },
    duration_ms: 862,
    total_cost_usd: 0.0029,
  });
  return vi.fn<CommandRunner>(async () => ({ code: 0, stdout, stderr: '', ...result }));
}

describe('askClaude', () => {
  it('zwraca odpowiedź, pełną nazwę modelu i statystyki', async () => {
    expect(await askClaude('Pytanie', config, setup())).toEqual({
      text: 'Gotowe.',
      model: 'claude-opus-5-6',
      durationMs: 862,
      costUsd: 0.0029,
    });
  });

  it('ustawia model i effort, wyłącza narzędzia, a pytanie podaje poza poleceniem', async () => {
    const run: Mock<CommandRunner> = setup();
    await askClaude('Pytanie & "test"', config, run);
    const [command, input] = run.mock.calls[0]!;
    expect(command).toContain('--model claude-opus-5-6 --effort high');
    expect(command).toContain('--tools ""');
    expect(command).not.toContain('Pytanie');
    expect(input).toBe('Pytanie & "test"');
  });

  it.each([
    {
      name: 'błąd z CLI',
      result: { code: 1, stdout: '{"is_error":true,"result":"Zły model"}' },
      message: 'Zły model',
    },
    {
      name: 'brak polecenia claude',
      result: { code: 1, stdout: '', stderr: 'claude: not found' },
      message: 'claude: not found',
    },
    {
      name: 'pustą odpowiedź',
      result: { stdout: '{"is_error":false,"result":""}' },
      message: 'brak odpowiedzi',
    },
  ])('zgłasza $name', async ({ result, message }) => {
    await expect(askClaude('Pytanie', config, setup(result))).rejects.toThrow(message);
  });
});
