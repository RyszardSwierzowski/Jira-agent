import type { Config } from '../config/env.model.js';
import type { JiraClient } from '../jira/client.model.js';

/** Część klienta Jira potrzebna do wyszukania zadań bota. */
export type FindBotIssuesJira = Pick<JiraClient, 'getStatuses' | 'searchIssues'>;

/** Część konfiguracji wskazująca zadania bota. */
export type FindBotIssuesConfig = Pick<Config, 'BOT_ACCOUNT_ID' | 'TRIGGER_STATUS' | 'ISSUE_TYPES'>;
