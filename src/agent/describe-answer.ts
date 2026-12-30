import type { ClaudeAnswer, ClaudeConfig } from '../models/claude/claude.model.js';

/** Składa wpis do konsoli: klucz zadania, odpowiedź Claude oraz model, effort, czas i szacowany koszt. */
export function describeAnswer(key: string, answer: ClaudeAnswer, config: ClaudeConfig): string {
  const time: string =
    answer.durationMs === undefined ? '?' : (answer.durationMs / 1000).toFixed(1);
  const cost: string = answer.costUsd === undefined ? '?' : answer.costUsd.toFixed(4);
  return (
    `${key}: odpowiedź Claude:\n${answer.text}\n` +
    `[model: ${answer.model}, effort: ${config.CLAUDE_EFFORT}, czas: ${time} s, szac. koszt: $${cost}]`
  );
}
