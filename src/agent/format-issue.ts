import type { JiraIssue } from '../jira/models/client.model.js';

/** Składa jednolinijkowy opis zadania: klucz, tytuł, status i nazwa przypisanego konta. */
export function formatIssue(issue: JiraIssue): string {
  const { summary, status, assignee } = issue.fields;
  return `${issue.key}  ${summary}  [${status?.name}]  -> ${assignee?.displayName ?? 'nieprzypisane'}`;
}
