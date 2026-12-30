import type { FindBotIssuesConfig, FindBotIssuesJira } from './find-bot-issues.model.js';
import type {
  HandleIssueConfig,
  HandleIssueJira,
  HandleIssueResult,
} from './handle-issue.model.js';

/** Część klienta Jira potrzebna do obsługi całej listy zadań. */
export type HandleBotIssuesJira = FindBotIssuesJira & HandleIssueJira;

/** Część konfiguracji potrzebna do obsługi całej listy zadań. */
export type HandleBotIssuesConfig = FindBotIssuesConfig & HandleIssueConfig;

/** Wynik obsługi jednego zadania z listy; `failed` oznacza błąd, który nie przerwał pozostałych. */
export type BotIssueResult = { key: string } & (
  HandleIssueResult | { outcome: 'failed'; error: unknown }
);
