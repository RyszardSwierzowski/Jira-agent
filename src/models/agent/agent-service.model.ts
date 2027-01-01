import type { Config } from '../config/env.model.js';
import type { JiraClient, JiraIssue } from '../jira/client.model.js';
import type { Logger } from '../utils/utils.model.js';

/** Część klienta Jira potrzebna do wyszukania zadań bota. */
export type FindBotIssuesJira = Pick<JiraClient, 'getStatuses' | 'searchIssues'>;

/** Część konfiguracji wskazująca zadania bota. */
export type FindBotIssuesConfig = Pick<Config, 'BOT_ACCOUNT_ID' | 'TRIGGER_STATUS' | 'ISSUE_TYPES'>;

/** Część klienta Jira potrzebna do obsługi zadania. */
export type HandleIssueJira = Pick<
  JiraClient,
  'getIssue' | 'addComment' | 'transitionIssueToStatus'
>;

/** Część konfiguracji z regułami wyzwalania. */
export type HandleIssueConfig = Pick<
  Config,
  'BOT_ACCOUNT_ID' | 'TRIGGER_STATUS' | 'TARGET_STATUS' | 'ISSUE_TYPES'
>;

/** Pisze treść komentarza do zadania. */
export type CommentWriter = (issue: JiraIssue) => Promise<string>;

/** Powód pominięcia zadania. */
export type SkipReason = 'not-assigned-to-bot' | 'issue-type-disabled' | 'not-in-trigger-status';

/** Wynik obsługi zadania: wykonano akcję albo pominięto z podaniem powodu. */
export type HandleIssueResult =
  { outcome: 'handled'; commentId: string } | { outcome: 'skipped'; reason: SkipReason };

/** Część klienta Jira potrzebna do obsługi całej listy zadań. */
export type HandleBotIssuesJira = FindBotIssuesJira & HandleIssueJira;

/** Część konfiguracji potrzebna do obsługi całej listy zadań. */
export type HandleBotIssuesConfig = FindBotIssuesConfig & HandleIssueConfig;

/** Wynik obsługi jednego zadania z listy; `failed` oznacza błąd, który nie przerwał pozostałych. */
export type BotIssueResult = { key: string } & (
  HandleIssueResult | { outcome: 'failed'; error: unknown }
);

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
  logger?: Logger;
}
