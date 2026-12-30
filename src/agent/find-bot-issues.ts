import type { JiraIssue, JiraStatusInfo } from '../models/jira/client.model.js';
import { IssueType } from '../models/jira/issue-type.model.js';
import type {
  FindBotIssuesConfig,
  FindBotIssuesJira,
} from '../models/agent/find-bot-issues.model.js';

/** Zwraca warunek JQL dla wybranych rodzajów zadań; pusty, gdy wybrano oba. */
function issueTypeClause(types: ReadonlySet<IssueType>): string {
  if (types.has(IssueType.Task) && types.has(IssueType.Subtask)) return '';
  const operator: string = types.has(IssueType.Subtask) ? 'in' : 'not in';
  return ` AND issuetype ${operator} subTaskIssueTypes()`;
}

/**
 * Pobiera zadania wybranych rodzajów przypisane do bota w statusie wyzwalającym, od najstarszego (najwyżej 100).
 * Rzuca błąd, gdy Jira nie zna statusu wyzwalającego.
 */
export async function findBotIssues(
  jira: FindBotIssuesJira,
  config: FindBotIssuesConfig,
): Promise<JiraIssue[]> {
  // JQL nie rozumie polskich nazw statusów i bez błędu zwraca pustą listę, dlatego filtrujemy po id.
  const statuses: JiraStatusInfo[] = await jira.getStatuses();
  const wanted: string = config.TRIGGER_STATUS.toLowerCase();
  // Różne projekty mogą mieć osobne statusy o tej samej nazwie.
  const ids: string[] = statuses.filter((s) => s.name.toLowerCase() === wanted).map((s) => s.id);
  if (ids.length === 0) {
    throw new Error(`Jira nie zna statusu "${config.TRIGGER_STATUS}" (TRIGGER_STATUS)`);
  }
  return jira.searchIssues(
    `assignee = "${config.BOT_ACCOUNT_ID}" AND status in (${ids.join(', ')})` +
      `${issueTypeClause(config.ISSUE_TYPES)} ORDER BY created ASC`,
  );
}
