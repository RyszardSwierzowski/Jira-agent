import { describe, expect, it, vi, type Mock } from 'vitest';
import { writeJoke } from '../../src/agent/write-joke.js';
import {
  ClaudeEffort,
  ClaudeModel,
  type ClaudeConfig,
} from '../../src/models/claude/claude.model.js';
import type { CommandRunner } from '../../src/models/claude/command.model.js';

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

describe('writeJoke', () => {
  it('zwraca sam żart i loguje odpowiedź', async () => {
    const run: Mock<CommandRunner> = setup('Żart.');
    const log: Mock<(message: string) => void> = vi.fn<(message: string) => void>();
    expect(await writeJoke('JAT-1', config, run, log)).toBe('Żart.');
    expect(log.mock.calls[0]![0]).toContain('JAT-1: odpowiedź Claude:\nŻart.');
  });

  it('przyjmuje 20 wyrazów i nie liczy myślnika', async () => {
    const joke: string = `${Array(19).fill('słowo').join(' ')} – koniec`;
    const run: Mock<CommandRunner> = setup(joke);
    expect(await writeJoke('JAT-1', config, run, vi.fn())).toBe(joke);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('za długi żart odrzuca i prosi o nowy', async () => {
    const run: Mock<CommandRunner> = setup(TOO_LONG, 'Krótki.');
    expect(await writeJoke('JAT-1', config, run, vi.fn())).toBe('Krótki.');
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('po trzech za długich żartach rzuca błąd', async () => {
    const run: Mock<CommandRunner> = setup(TOO_LONG);
    await expect(writeJoke('JAT-1', config, run, vi.fn())).rejects.toThrow(/do 20 wyrazów/);
    expect(run).toHaveBeenCalledTimes(3);
  });
});
