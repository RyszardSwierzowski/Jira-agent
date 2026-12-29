import { describe, expect, it } from 'vitest';
import { describeError, describeResult } from '../../src/agent/describe-result.js';
import type { BotIssueResult } from '../../src/agent/models/handle-bot-issues.model.js';
import { JiraApiError } from '../../src/jira/models/errors.model.js';
import { HttpStatus } from '../../src/jira/models/http.model.js';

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

describe('describeResult', () => {
  it.each<{ result: BotIssueResult; expected: string }>([
    {
      result: { key: 'JAT-1', outcome: 'handled', commentId: '100' },
      expected: 'JAT-1: obsłużone, komentarz id=100',
    },
    {
      result: { key: 'JAT-1', outcome: 'skipped', reason: 'not-in-trigger-status' },
      expected: 'JAT-1: pominięte (not-in-trigger-status)',
    },
    {
      result: { key: 'JAT-1', outcome: 'failed', error: new Error('brak przejścia') },
      expected: 'JAT-1: błąd: brak przejścia',
    },
  ])('opisuje wynik: $expected', ({ result, expected }) => {
    expect(describeResult(result)).toBe(expected);
  });
});
