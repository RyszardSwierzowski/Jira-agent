import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { createLogger, getNumberOrUndefined } from '../../src/utils/utils.js';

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

describe('createLogger', () => {
  let stdout: MockInstance;
  let stderr: MockInstance;

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2027, 0, 1, 9, 5, 7) });
    // Testy działają też w GitHub Actions, gdzie ta zmienna jest ustawiona.
    vi.stubEnv('GITHUB_ACTIONS', undefined);
    stdout = vi.spyOn(console, 'info').mockReturnValue();
    stderr = vi.spyOn(console, 'error').mockReturnValue();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('dodaje czas, poziom i kontekst', () => {
    createLogger('JAT-1').info('start');
    expect(stdout).toHaveBeenCalledExactlyOnceWith('09:05:07 INFO  JAT-1: start');
  });

  it('bez kontekstu wypisuje sam tekst, a withContext go dodaje', () => {
    const warning: MockInstance = vi.spyOn(console, 'warn').mockReturnValue();
    createLogger().error('awaria');
    createLogger('JAT-1').withContext('JAT-2').warn('uwaga');
    expect(stderr).toHaveBeenCalledExactlyOnceWith('09:05:07 ERROR awaria');
    expect(warning).toHaveBeenCalledExactlyOnceWith('09:05:07 WARN  JAT-2: uwaga');
  });

  it.each(['\n', '\r\n', '\r'])('po znaku nowej linii %j nie zaczyna linii od ::', (newLine) => {
    createLogger().info(`Claude:${newLine}::error::podszycie`);
    expect(stdout).toHaveBeenCalledExactlyOnceWith(
      '09:05:07 INFO  Claude:\n  | ::error::podszycie',
    );
  });

  it('w GitHub Actions błędy i ostrzeżenia są adnotacjami, a info zwykłym wpisem', () => {
    vi.stubEnv('GITHUB_ACTIONS', 'true');
    const annotations: MockInstance = vi.spyOn(console, 'log').mockReturnValue();
    createLogger('JAT-1').error('100%\ndruga linia');
    createLogger('JAT-1').warn('uwaga');
    createLogger('JAT-1').info('start');
    expect(annotations.mock.calls).toEqual([
      ['::error::JAT-1: 100%25%0Adruga linia'],
      ['::warning::JAT-1: uwaga'],
    ]);
    expect(stdout).toHaveBeenCalledExactlyOnceWith('09:05:07 INFO  JAT-1: start');
    expect(stderr).not.toHaveBeenCalled();
  });
});
