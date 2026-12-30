import type { Config } from '../../config/models/env.model.js';
import type { createJiraClient } from '../client.js';

/** Konto użytkownika Jira. */
export interface JiraUser {
  accountId: string;
  displayName: string;
  active: boolean;
}

/** Zadanie Jira; obecność pól w `fields` zależy od tego, o które poproszono w zapytaniu. */
export interface JiraIssue {
  id: string;
  key: string;
  fields: {
    summary?: string;
    description?: unknown; // ADF
    status?: { name: string };
    issuetype?: { name: string; subtask: boolean };
    assignee?: { accountId: string; displayName: string } | null;
  };
}

/** Status zadania z id, którego można użyć w JQL; `name` jest w języku konta bota. */
export interface JiraStatusInfo {
  id: string;
  name: string;
}

/** Przejście workflow, czyli dozwolona zmiana statusu zadania. */
export interface JiraTransition {
  id: string;
  name: string;
  /** Status, do którego prowadzi przejście. */
  to: { name: string };
}

/** Część konfiguracji potrzebna klientowi Jira. */
export type JiraConfig = Pick<Config, 'JIRA_BASE_URL' | 'JIRA_EMAIL' | 'JIRA_API_TOKEN'>;

/** Opcje wyszukiwania zadań. */
export interface SearchOptions {
  fields?: string[];
  /** Maksymalna liczba zadań łącznie (domyślnie 100). */
  limit?: number;
}

/** Jedna strona wyników `/search/jql`; brak `nextPageToken` oznacza ostatnią stronę. */
export interface SearchPage {
  issues: JiraIssue[];
  nextPageToken?: string;
}

/** Klient zwracany przez `createJiraClient`. */
export type JiraClient = ReturnType<typeof createJiraClient>;
