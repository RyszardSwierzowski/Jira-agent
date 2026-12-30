import { describe, expect, it } from 'vitest';
import { describeAnswer } from '../../src/agent/describe-answer.js';
import {
  ClaudeEffort,
  ClaudeModel,
  type ClaudeConfig,
} from '../../src/models/claude/claude.model.js';

const config: ClaudeConfig = { CLAUDE_MODEL: ClaudeModel.Haiku, CLAUDE_EFFORT: ClaudeEffort.Low };

describe('describeAnswer', () => {
  it.each([
    { stats: { durationMs: 1234, costUsd: 0.0058 }, expected: 'czas: 1.2 s, szac. koszt: $0.0058' },
    { stats: {}, expected: 'czas: ? s, szac. koszt: $?' },
  ])('opisuje odpowiedź: $expected', ({ stats, expected }) => {
    expect(describeAnswer('JAT-1', { text: 'Tekst', model: 'model-x', ...stats }, config)).toBe(
      `JAT-1: odpowiedź Claude:\nTekst\n[model: model-x, effort: low, ${expected}]`,
    );
  });
});
