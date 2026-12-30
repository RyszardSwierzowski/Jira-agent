import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { tmpdir } from 'node:os';
import type { CommandResult } from '../models/claude/command.model.js';

const TIMEOUT_MS: number = 120_000;

/**
 * Kończy polecenie i czeka, aż to się stanie, żeby wyjście z aplikacji nie zostawiło go w tle.
 * Na Windowsie zamyka też procesy potomne, bo samo `kill` kończy tylko powłokę.
 */
function killTree(child: ChildProcessWithoutNullStreams): Promise<void> {
  return new Promise((resolve) => {
    if (process.platform !== 'win32' || child.pid === undefined) {
      child.kill();
      resolve();
      return;
    }
    spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { windowsHide: true })
      .on('error', () => {
        child.kill();
        resolve();
      })
      .on('close', () => resolve());
  });
}

/**
 * Uruchamia polecenie w katalogu tymczasowym, bez dostępu do tokenu Jiry; rzuca błąd po przekroczeniu czasu.
 * Polecenie przechodzi przez powłokę (na Windowsie `claude` to plik .cmd), więc nie wstawiaj do niego
 * danych z zewnątrz: przekazuj je przez `input`.
 */
export function runCommand(
  command: string,
  input: string,
  timeoutMs: number = TIMEOUT_MS,
): Promise<CommandResult> {
  return new Promise((resolve, reject) => {
    const child: ChildProcessWithoutNullStreams = spawn(command, {
      shell: true,
      cwd: tmpdir(),
      env: { ...process.env, JIRA_API_TOKEN: undefined },
      windowsHide: true,
    });
    let stdout: string = '';
    let stderr: string = '';
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => (stdout += chunk));
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => (stderr += chunk));

    let timedOut: boolean = false;
    const timer: NodeJS.Timeout = setTimeout(() => {
      timedOut = true;
      void killTree(child).then(() =>
        reject(new Error(`Polecenie przekroczyło limit czasu ${timeoutMs / 1000} s`)),
      );
    }, timeoutMs);
    child.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (!timedOut) resolve({ code, stdout, stderr });
    });
    // Proces mógł się skończyć przed odczytaniem wejścia; o wyniku decyduje kod wyjścia.
    child.stdin.on('error', () => undefined);
    child.stdin.end(input);
  });
}
