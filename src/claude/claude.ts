import { runCommand } from './command.js';
import type { ClaudeAnswer, ClaudeCliOutput, ClaudeConfig } from '../models/claude/claude.model.js';
import type { CommandResult, CommandRunner } from '../models/claude/command.model.js';

/** Odczytuje JSON z wyjścia CLI; zwraca `undefined`, gdy to nie jest JSON (np. brak polecenia `claude`). */
function parseOutput(stdout: string): ClaudeCliOutput | undefined {
  try {
    return JSON.parse(stdout) as ClaudeCliOutput;
  } catch {
    return undefined;
  }
}

/**
 * Zadaje pytanie przez Claude CLI (`claude -p`) i zwraca odpowiedź; rzuca błąd, gdy CLI zawiedzie.
 * Claude działa bez narzędzi i bez ustawień użytkownika, więc może tylko odpowiedzieć tekstem.
 */
export async function askClaude(
  prompt: string,
  config: ClaudeConfig,
  run: CommandRunner = runCommand,
): Promise<ClaudeAnswer> {
  const command: string =
    `claude -p --output-format json --model ${config.CLAUDE_MODEL} --effort ${config.CLAUDE_EFFORT} ` +
    '--safe-mode --tools "" --no-session-persistence';
  const { code, stdout, stderr }: CommandResult = await run(command, prompt);
  const output: ClaudeCliOutput | undefined = parseOutput(stdout);
  const text: string = output?.result?.trim() ?? '';

  if (code !== 0 || !output || output.is_error || text === '') {
    throw new Error(`Claude CLI (kod ${code}): ${text || stderr.trim() || 'brak odpowiedzi'}`);
  }
  return {
    text,
    model: Object.keys(output.modelUsage ?? {}).join(', ') || config.CLAUDE_MODEL,
    durationMs: output.duration_ms,
    costUsd: output.total_cost_usd,
  };
}
