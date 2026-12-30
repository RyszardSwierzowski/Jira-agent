import { describe, expect, it } from 'vitest';
import { parseIssueKey } from '../../src/agent/parse-issue-key.js';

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
