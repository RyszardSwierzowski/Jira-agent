import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runCommand } from '../../src/claude/command.js';

/** Zwraca ścieżkę do pliku z `tests/claude/fixtures`. */
function fixture(name: string): string {
  return fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));
}

/** Sprawdza, czy proces o podanym numerze działa. */
function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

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

describe('runCommand: zamykanie procesów', () => {
  let directory: string;
  let pidFile: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'jira-agent-'));
    pidFile = join(directory, 'pids.json');
  });
  afterEach(() => rmSync(directory, { recursive: true, force: true }));

  /** Odczytuje numery obu procesów zapisane przez `process-tree.mjs`. */
  const readPids = (): number[] => JSON.parse(readFileSync(pidFile, 'utf8')) as number[];

  /** Czeka, aż oba procesy znikną; system usuwa je z listy z małym opóźnieniem. */
  const expectAllStopped = async (): Promise<void> => {
    const pids: number[] = readPids();
    expect(pids).toHaveLength(2);
    await vi.waitFor(() => expect(pids.filter(isRunning)).toEqual([]), { timeout: 2_000 });
  };

  it('po przekroczeniu czasu zamyka też procesy potomne', async () => {
    const command: string = `node "${fixture('process-tree.mjs')}" "${pidFile}"`;
    await expect(runCommand(command, '', 2_000)).rejects.toThrow(/limit czasu/);
    await expectAllStopped();
  }, 15_000);

  // Windows nie zna SIGTERM: taskkill od razu zamyka procesy siłą.
  it.skipIf(process.platform === 'win32')(
    'zamyka siłą procesy, które ignorują SIGTERM',
    async () => {
      const command: string = `node "${fixture('process-tree.mjs')}" "${pidFile}" ignore`;
      await expect(runCommand(command, '', 2_000)).rejects.toThrow(/limit czasu/);
      await expectAllStopped();
    },
    15_000,
  );

  it.skipIf(process.platform === 'win32')(
    'zamknięcie aplikacji sygnałem zamyka też polecenie',
    async () => {
      const app: ChildProcess = spawn(process.execPath, [
        '--import',
        'tsx',
        fixture('run-command.ts'),
        `node "${fixture('process-tree.mjs')}" "${pidFile}"`,
      ]);
      await vi.waitFor(() => expect(readPids()).toHaveLength(2), { timeout: 10_000 });
      app.kill('SIGTERM');
      await expectAllStopped();
    },
    15_000,
  );
});
