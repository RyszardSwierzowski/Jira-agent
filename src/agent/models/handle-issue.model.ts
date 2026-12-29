import type { Config } from '../../config/models/env.model.js';
import type { JiraClient, JiraIssue } from '../../jira/models/client.model.js';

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
