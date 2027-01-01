import type { Logger, LogLevel } from '../models/utils/utils.model.js';

/** Zamienia tekst na liczbę; brak wartości, pusty tekst i wartość niebędąca skończoną liczbą dają `undefined`. */
export function getNumberOrUndefined(value: string | null | undefined): number | undefined {
  // Number(null) i Number('') dają 0, więc brak wartości wyglądałby jak zero.
  if (!value?.trim()) return undefined;
  const parsedNumber: number = Number(value);
  return Number.isFinite(parsedNumber) ? parsedNumber : undefined;
}

/** Zapisuje zawartość adnotacji GitHuba w jednej linii, tak jak wymaga tego polecenie `::error::`. */
function escapeAnnotation(text: string): string {
  return text.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
}

/** Wypisuje wpis: info na stdout, a warn i error na stderr albo, w GitHub Actions, jako adnotacje. */
function writeLog(level: LogLevel, message: string): void {
  if (level !== 'info' && process.env.GITHUB_ACTIONS === 'true') {
    console.log(`::${level === 'warn' ? 'warning' : 'error'}::${escapeAnnotation(message)}`);
    return;
  }
  const time: string = new Date().toTimeString().slice(0, 8);
  // GitHub wykonuje linie zaczynające się od `::`, a treść pochodzi też z Jiry i od Claude, stąd znak `|`.
  const text: string = message.replace(/\r\n|\r|\n/g, '\n  | ');
  console[level](`${time} ${level.toUpperCase().padEnd(5)} ${text}`);
}

/** Tworzy logger z czasem i poziomem wpisu; `context`, np. numer zadania, trafia na początek każdego wpisu. */
export function createLogger(context?: string): Logger {
  const prefix: string = context ? `${context}: ` : '';
  return {
    info: (message) => writeLog('info', prefix + message),
    warn: (message) => writeLog('warn', prefix + message),
    error: (message) => writeLog('error', prefix + message),
    withContext: (newContext) => createLogger(newContext),
  };
}
