import { afterEach, describe, expect, it, vi } from 'vitest';
import { runCommand } from '../../src/claude/command.js';

describe('runCommand', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('przekazuje wejście w UTF-8 i zwraca wyjście', async () => {
    expect(
      await runCommand('node -e "process.stdin.pipe(process.stdout)"', 'żółta & "gęś"'),
    ).toEqual({ code: 0, stdout: 'żółta & "gęś"', stderr: '' });
  });

  it('zwraca kod wyjścia nieudanego polecenia', async () => {
    expect(await runCommand('node -e "process.exit(3)"', '')).toMatchObject({ code: 3 });
  });

  it('nie przekazuje tokenu Jiry', async () => {
    vi.stubEnv('JIRA_API_TOKEN', 'secret');
    expect(
      await runCommand('node -e "console.log(String(process.env.JIRA_API_TOKEN))"', ''),
    ).toMatchObject({ stdout: 'undefined\n' });
  });

  it('przerywa polecenie po przekroczeniu czasu', async () => {
    await expect(runCommand('node -e "setTimeout(() => {}, 10000)"', '', 300)).rejects.toThrow(
      /limit czasu/,
    );
  });
});
