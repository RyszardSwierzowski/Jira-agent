import type { JiraIssue } from '../models/jira/client.model.js';
import { IssueType } from '../models/jira/issue-type.model.js';
import { JiraStatus } from '../models/jira/status.model.js';
import type {
  CommentWriter,
  HandleIssueConfig,
  HandleIssueJira,
  HandleIssueResult,
  SkipReason,
} from '../models/agent/handle-issue.model.js';

/** Sprawdza, czy rodzaj zadania (główne lub subtask) jest włączony w `ISSUE_TYPES`. */
export function isIssueTypeEnabled(
  issue: JiraIssue,
  config: Pick<HandleIssueConfig, 'ISSUE_TYPES'>,
): boolean {
  return config.ISSUE_TYPES.has(
    issue.fields.issuetype?.subtask ? IssueType.Subtask : IssueType.Task,
  );
}

/** Zwraca powód pominięcia zadania albo `undefined`, gdy bot ma je obsłużyć. */
export function getSkipReason(issue: JiraIssue, config: HandleIssueConfig): SkipReason | undefined {
  if (issue.fields.assignee?.accountId !== config.BOT_ACCOUNT_ID) return 'not-assigned-to-bot';
  if (!isIssueTypeEnabled(issue, config)) return 'issue-type-disabled';
  if (issue.fields.status?.name.toLowerCase() !== config.TRIGGER_STATUS.toLowerCase()) {
    return 'not-in-trigger-status';
  }
  return undefined;
}

/**
 * Przenosi zadanie do „W toku” i potwierdza to ponownym odczytem; zwraca odświeżone zadanie.
 * Rzuca błąd, gdy zmiana się nie udała albo zadanie w międzyczasie zabrano botowi.
 */
async function startWork(
  key: string,
  jira: HandleIssueJira,
  config: HandleIssueConfig,
): Promise<JiraIssue> {
  await jira.transitionIssueToStatus(key, JiraStatus.InProgress);
  const issue: JiraIssue = await jira.getIssue(key);
  // Te same reguły co na wejściu, tylko z oczekiwanym statusem „W toku”.
  const reason: SkipReason | undefined = getSkipReason(issue, {
    ...config,
    TRIGGER_STATUS: JiraStatus.InProgress,
  });
  if (reason) {
    throw new Error(
      `${key}: nie rozpoczęto pracy, po zmianie statusu na "${JiraStatus.InProgress}" ` +
        `zadanie ma status "${issue.fields.status?.name}" (${reason})`,
    );
  }
  return issue;
}

/**
 * Obsługuje zadanie bota w statusie wyzwalającym, a inne pomija: przenosi je do „W toku”, dopiero wtedy uruchamia
 * `writeComment`, dodaje komentarz i przenosi zadanie do statusu docelowego.
 * Błędy przekazuje dalej; po błędzie w trakcie pracy zadanie zostaje w „W toku” i bot sam go nie ponowi.
 * ID dodanego komentarza przekazuje do `log`, domyślnie do konsoli.
 */
export async function handleIssue(
  key: string,
  jira: HandleIssueJira,
  config: HandleIssueConfig,
  writeComment: CommentWriter,
  log: (message: string) => void = console.log,
): Promise<HandleIssueResult> {
  // Świeży odczyt: dane z webhooka lub wyszukiwania mogą być już nieaktualne.
  const issue: JiraIssue = await jira.getIssue(key);
  const reason: SkipReason | undefined = getSkipReason(issue, config);
  if (reason) return { outcome: 'skipped', reason };

  // Komentarz (Claude) powstaje dopiero, gdy Jira potwierdzi status „W toku”.
  const started: JiraIssue = await startWork(key, jira, config);
  const text: string = await writeComment(started);
  // Status docelowy na końcu, żeby do weryfikacji nie trafiło zadanie bez komentarza.
  const comment: { id: string } = await jira.addComment(key, text);
  // Od razu, żeby ID było w logu także wtedy, gdy nie uda się zmiana statusu.
  log(`${key}: dodano komentarz, id=${comment.id}`);
  await jira.transitionIssueToStatus(key, config.TARGET_STATUS);
  return { outcome: 'handled', commentId: comment.id };
}
