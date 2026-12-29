import type { JiraIssue } from '../jira/models/client.model.js';
import { IssueType } from '../jira/models/issue-type.model.js';
import type {
  CommentWriter,
  HandleIssueConfig,
  HandleIssueJira,
  HandleIssueResult,
  SkipReason,
} from './models/handle-issue.model.js';

/** Zwraca powód pominięcia zadania albo `undefined`, gdy bot ma je obsłużyć. */
export function getSkipReason(issue: JiraIssue, config: HandleIssueConfig): SkipReason | undefined {
  if (issue.fields.assignee?.accountId !== config.BOT_ACCOUNT_ID) return 'not-assigned-to-bot';
  const type: IssueType = issue.fields.issuetype?.subtask ? IssueType.Subtask : IssueType.Task;
  if (!config.ISSUE_TYPES.has(type)) return 'issue-type-disabled';
  if (issue.fields.status?.name.toLowerCase() !== config.TRIGGER_STATUS.toLowerCase()) {
    return 'not-in-trigger-status';
  }
  return undefined;
}

/**
 * Przenosi zadanie bota ze statusu wyzwalającego do docelowego i dodaje komentarz od `writeComment`; inne zadania pomija.
 * Błędy przekazuje dalej. Gdy zawiedzie `writeComment`, Jira pozostaje bez zmian; gdy samo dodanie komentarza, zadanie zostaje w statusie docelowym.
 */
export async function handleIssue(
  key: string,
  jira: HandleIssueJira,
  config: HandleIssueConfig,
  writeComment: CommentWriter,
): Promise<HandleIssueResult> {
  // Świeży odczyt: dane z webhooka lub wyszukiwania mogą być już nieaktualne.
  const issue: JiraIssue = await jira.getIssue(key);
  const reason: SkipReason | undefined = getSkipReason(issue, config);
  if (reason) return { outcome: 'skipped', reason };

  // Treść powstaje przed zmianami w Jirze, żeby błąd jej autora nie zostawił zadania w połowie obsługi.
  const text: string = await writeComment(issue);
  // Najpierw status: wyłącza ponowne wyzwolenie, więc nieudana próba nie mnoży komentarzy.
  await jira.transitionIssueToStatus(key, config.TARGET_STATUS);
  const comment: { id: string } = await jira.addComment(key, text);
  return { outcome: 'handled', commentId: comment.id };
}
