/** Poziom wpisu w logu: postęp, ostrzeżenie albo błąd. */
export type LogLevel = 'info' | 'warn' | 'error';

/** Zapisuje wpisy w logu na trzech poziomach. */
export interface Logger {
  info: (message: string) => void;
  warn: (message: string) => void;
  error: (message: string) => void;
  /** Zwraca logger, który zaczyna każdy wpis podanym kontekstem, np. numerem zadania. */
  withContext: (context: string) => Logger;
}
