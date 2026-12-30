import { describe, expect, it } from 'vitest';
import { getNumberOrUndefined } from '../../src/utils/utils.js';

describe('getNumberOrUndefined', () => {
  it.each([
    ['30', 30],
    ['0', 0],
    ['-1.5', -1.5],
    [' 7 ', 7],
  ])('zamienia "%s" na liczbę', (value, expected) => {
    expect(getNumberOrUndefined(value)).toBe(expected);
  });

  it.each([null, undefined, '', '  ', 'abc', '30 s', 'Infinity', 'Wed, 30 Dec 2026 10:00:00 GMT'])(
    'dla %j zwraca undefined',
    (value) => {
      expect(getNumberOrUndefined(value)).toBeUndefined();
    },
  );
});
