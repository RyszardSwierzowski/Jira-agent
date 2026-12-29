import type { JiraIssue } from '../jira/models/client.model.js';
import type {
  HandleIssueConfig,
  HandleIssueJira,
  HandleIssueResult,
  SkipReason,
} from './models/handle-issue.model.js';
import { randomSentence } from './random-sentence.js';

/** Zwraca powód pominięcia zadania albo `undefined`, gdy bot ma je obsłużyć. */
export function getSkipReason(issue: JiraIssue, config: HandleIssueConfig): SkipReason | undefined {
  if (issue.fields.assignee?.accountId !== config.BOT_ACCOUNT_ID) return 'not-assigned-to-bot';
  if (issue.fields.status?.name.toLowerCase() !== config.TRIGGER_STATUS.toLowerCase()) {
    return 'not-in-trigger-status';
  }
  return undefined;
}

/**
 * Przenosi zadanie bota ze statusu wyzwalającego do docelowego i dodaje komentarz z losowym zdaniem; inne zadania pomija.
 * Błędy klienta Jira przekazuje dalej. Gdy zawiedzie sam komentarz, zadanie zostaje w statusie docelowym.
 */
export async function handleIssue(
  key: string,
  jira: HandleIssueJira,
  config: HandleIssueConfig,
): Promise<HandleIssueResult> {
  // Świeży odczyt: dane z webhooka lub wyszukiwania mogą być już nieaktualne.
  const issue: JiraIssue = await jira.getIssue(key);
  const reason: SkipReason | undefined = getSkipReason(issue, config);
  if (reason) return { outcome: 'skipped', reason };

  // Najpierw status: wyłącza ponowne wyzwolenie, więc nieudana próba nie mnoży komentarzy.
  await jira.transitionIssueToStatus(key, config.TARGET_STATUS);
  const comment: { id: string } = await jira.addComment(
    key,
    `Agent pobrał zadanie ${key} z Jiry.\n${randomSentence()}`,
  );
  return { outcome: 'handled', commentId: comment.id };
}
