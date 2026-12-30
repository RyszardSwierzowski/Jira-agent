/** Wynik zakończonego polecenia systemowego. */
export interface CommandResult {
  code: number | null;
  stdout: string;
  stderr: string;
}

/** Uruchamia polecenie powłoki, podając mu `input` na standardowe wejście. */
export type CommandRunner = (command: string, input: string) => Promise<CommandResult>;
