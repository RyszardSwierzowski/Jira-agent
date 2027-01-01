import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { tmpdir } from 'node:os';
import { setTimeout as sleep } from 'node:timers/promises';
import type { CommandResult } from '../models/claude/command.model.js';

const TIMEOUT_MS: number = 120_000;
/** Czas na dobrowolne zakończenie procesów, zanim zostaną zamknięte siłą. */
const KILL_GRACE_MS: number = 2_000;
const KILL_POLL_MS: number = 50;
const IS_WINDOWS: boolean = process.platform === 'win32';
const FORWARDED_SIGNALS: NodeJS.Signals[] = ['SIGINT', 'SIGTERM', 'SIGHUP'];

/** Wysyła sygnał do całej grupy procesów (0 tylko sprawdza, czy istnieje); `false`, gdy grupy już nie ma. */
function signalGroup(groupId: number, signal: NodeJS.Signals | 0): boolean {
  try {
    // Ujemny numer oznacza grupę, a nie pojedynczy proces.
    process.kill(-groupId, signal);
    return true;
  } catch {
    return false;
  }
}

/** Prosi grupę procesów o zakończenie i czeka na nie; po `KILL_GRACE_MS` zamyka ją siłą. */
async function killGroup(groupId: number): Promise<void> {
  signalGroup(groupId, 'SIGTERM');
  for (let waited: number = 0; waited < KILL_GRACE_MS; waited += KILL_POLL_MS) {
    if (!signalGroup(groupId, 0)) return;
    await sleep(KILL_POLL_MS);
  }
  signalGroup(groupId, 'SIGKILL');
}

/** Zamyka na Windowsie proces razem z potomnymi, bo samo `kill` kończy tylko powłokę. */
function killWindowsTree(child: ChildProcessWithoutNullStreams): Promise<void> {
  return new Promise((resolve) => {
    spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { windowsHide: true })
      .on('error', () => {
        child.kill();
        resolve();
      })
      .on('close', () => resolve());
  });
}

/** Zamyka polecenie z procesami potomnymi i czeka na to, żeby nie zostały w tle. */
async function killTree(child: ChildProcessWithoutNullStreams): Promise<void> {
  if (child.pid === undefined) return;
  await (IS_WINDOWS ? killWindowsTree(child) : killGroup(child.pid));
}

/**
 * Uruchamia polecenie w katalogu tymczasowym, bez dostępu do tokenu Jiry; rzuca błąd po przekroczeniu czasu.
 * Polecenie przechodzi przez powłokę (na Windowsie `claude` to plik .cmd), więc nie wstawiaj do niego
 * danych z zewnątrz: przekazuj je przez `input`.
 * Poza Windowsem polecenie ma własną grupę procesów, więc sygnały kończące aplikację (np. Ctrl+C) są mu przekazywane.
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
      detached: !IS_WINDOWS,
    });

    /** Przekazuje sygnał grupie polecenia, a potem kończy nim aplikację, jak bez tej obsługi. */
    const forwardSignal = (signal: NodeJS.Signals): void => {
      stopForwarding();
      if (child.pid !== undefined) signalGroup(child.pid, signal);
      process.kill(process.pid, signal);
    };
    /** Przywraca domyślną reakcję aplikacji na sygnały. */
    const stopForwarding = (): void => {
      for (const signal of FORWARDED_SIGNALS) process.off(signal, forwardSignal);
    };
    if (!IS_WINDOWS) {
      for (const signal of FORWARDED_SIGNALS) process.on(signal, forwardSignal);
    }

    let stdout: string = '';
    let stderr: string = '';
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => (stdout += chunk));
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => (stderr += chunk));

    let timedOut: boolean = false;
    const timer: NodeJS.Timeout = setTimeout(() => {
      timedOut = true;
      void killTree(child).then(() => {
        stopForwarding();
        reject(new Error(`Polecenie przekroczyło limit czasu ${timeoutMs / 1000} s`));
      });
    }, timeoutMs);
    child.on('error', (error) => {
      clearTimeout(timer);
      stopForwarding();
      reject(error);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (timedOut) return;
      stopForwarding();
      resolve({ code, stdout, stderr });
    });
    // Proces mógł się skończyć przed odczytaniem wejścia; o wyniku decyduje kod wyjścia.
    child.stdin.on('error', () => undefined);
    child.stdin.end(input);
  });
}
