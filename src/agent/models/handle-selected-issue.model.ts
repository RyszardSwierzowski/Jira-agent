import type { Config } from '../../config/models/env.model.js';
import type { JiraClient } from '../../jira/models/client.model.js';

/** Część klienta Jira potrzebna do obsługi wskazanego zadania. */
export type HandleSelectedIssueJira = Pick<JiraClient, 'getIssue' | 'addComment' | 'updateComment'>;

/** Część konfiguracji z filtrem, który obowiązuje także wskazane zadanie. */
export type HandleSelectedIssueConfig = Pick<Config, 'ISSUE_TYPES'>;

/** Pisze żart do zadania o podanym kluczu. */
export type JokeWriter = (key: string) => Promise<string>;

/** Elementy podmieniane w testach. */
export interface HandleSelectedIssueOptions {
  /** Czeka podaną liczbę milisekund. */
  wait?: (ms: number) => Promise<unknown>;
  log?: (message: string) => void;
}
