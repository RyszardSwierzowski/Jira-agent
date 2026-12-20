import type { Config } from '../../config/models/env.model.js';
import type { createJiraClient } from '../client.js';

export interface JiraUser {
  accountId: string;
  displayName: string;
  active: boolean;
}

export interface JiraIssue {
  id: string;
  key: string;
  fields: {
    summary?: string;
    description?: unknown; // ADF
    status?: { name: string };
    assignee?: { accountId: string; displayName: string } | null;
  };
}

export interface JiraTransition {
  id: string;
  name: string;
  /** Status, do którego prowadzi przejście. */
  to: { name: string };
}

export type JiraConfig = Pick<Config, 'JIRA_BASE_URL' | 'JIRA_EMAIL' | 'JIRA_API_TOKEN'>;

export interface SearchOptions {
  fields?: string[];
  /** Maksymalna liczba zadań łącznie (domyślnie 100). */
  limit?: number;
}

export interface SearchPage {
  issues: JiraIssue[];
  nextPageToken?: string;
}

export type JiraClient = ReturnType<typeof createJiraClient>;
