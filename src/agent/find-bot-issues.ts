import type { JiraIssue, JiraStatusInfo } from '../jira/models/client.model.js';
import type { FindBotIssuesConfig, FindBotIssuesJira } from './models/find-bot-issues.model.js';

/**
 * Pobiera zadania przypisane do bota w statusie wyzwalającym, od najstarszego (najwyżej 100).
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
    `assignee = "${config.BOT_ACCOUNT_ID}" AND status in (${ids.join(', ')}) ORDER BY created ASC`,
  );
}
