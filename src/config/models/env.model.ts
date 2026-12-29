import type { ClaudeEffort } from '../../claude/models/claude.model.js';
import type { IssueType } from '../../jira/models/issue-type.model.js';
import type { JiraStatus } from '../../jira/models/status.model.js';

/** Zwalidowana konfiguracja aplikacji ze zmiennych środowiskowych. */
export interface Config {
  JIRA_BASE_URL: string;
  JIRA_EMAIL: string;
  JIRA_API_TOKEN: string;
  BOT_ACCOUNT_ID: string;
  TRIGGER_STATUS: JiraStatus;
  TARGET_STATUS: JiraStatus;
  /** Rodzaje zadań, którymi zajmuje się bot (co najmniej jeden). */
  ISSUE_TYPES: ReadonlySet<IssueType>;
  /** Alias (np. `opus`) albo pełna nazwa modelu. */
  CLAUDE_MODEL: string;
  CLAUDE_EFFORT: ClaudeEffort;
}
