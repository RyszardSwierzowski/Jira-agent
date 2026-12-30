import { setTimeout as sleep } from 'node:timers/promises';
import { struckTextWithReplyToAdf } from '../jira/adf.js';
import type { JiraIssue } from '../models/jira/client.model.js';
import { formatIssue } from './format-issue.js';
import { isIssueTypeEnabled } from './handle-issue.js';
import type { HandleIssueResult } from '../models/agent/handle-issue.model.js';
import type {
  HandleSelectedIssueConfig,
  HandleSelectedIssueJira,
  HandleSelectedIssueOptions,
  JokeWriter,
} from '../models/agent/handle-selected-issue.model.js';

const START_TEXT: string = 'Agent rozpoczyna pracę nad zadaniem.';
const END_TEXT: string = 'Agent zakończył pracę nad zadaniem.';
const DELAY_MS: number = 10_000;

/**
 * Obsługuje jedno wskazane zadanie niezależnie od jego statusu i osoby przypisanej; statusu nie zmienia.
 * Dodaje komentarz o rozpoczęciu, po 10 s przekreśla go i dopisuje żart, a na końcu dodaje komentarz o zakończeniu.
 * Pomija tylko rodzaj zadania wyłączony w `ISSUE_TYPES`. Błędy przekazuje dalej, bez komentarza o zakończeniu.
 */
export async function handleSelectedIssue(
  key: string,
  jira: HandleSelectedIssueJira,
  config: HandleSelectedIssueConfig,
  writeJoke: JokeWriter,
  { wait = sleep, log = console.log }: HandleSelectedIssueOptions = {},
): Promise<HandleIssueResult> {
  const issue: JiraIssue = await jira.getIssue(key);
  log(`Wskazane zadanie: ${formatIssue(issue)}`);
  if (!isIssueTypeEnabled(issue, config)) {
    return { outcome: 'skipped', reason: 'issue-type-disabled' };
  }

  const started: { id: string } = await jira.addComment(key, START_TEXT);
  log(`${key}: dodano komentarz o rozpoczęciu, id=${started.id}; czekam ${DELAY_MS / 1000} s`);
  await wait(DELAY_MS);

  const joke: string = await writeJoke(key);
  await jira.updateComment(key, started.id, struckTextWithReplyToAdf(START_TEXT, joke));
  log(`${key}: zmieniono komentarz o rozpoczęciu, id=${started.id}`);

  const finished: { id: string } = await jira.addComment(key, END_TEXT);
  log(`${key}: dodano komentarz o zakończeniu, id=${finished.id}`);
  return { outcome: 'handled', commentId: finished.id };
}
