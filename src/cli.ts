import { findBotIssues } from './agent/find-bot-issues.js';
import { handleIssue } from './agent/handle-issue.js';
import type { HandleIssueResult } from './agent/models/handle-issue.model.js';
import { loadConfig } from './config/env.js';
import type { Config } from './config/models/env.model.js';
import { createJiraClient } from './jira/client.js';
import type { JiraClient, JiraIssue } from './jira/models/client.model.js';
import { JiraApiError } from './jira/models/errors.model.js';

const USAGE: string = `Użycie: npm run cli -- <komenda> [argumenty]
  me                          dane konta bota
  issue <KLUCZ>               podgląd zadania
  search "<JQL>"              wyszukiwanie zadań
  assigned                    zadania bota czekające na obsługę
  comment <KLUCZ> "<tekst>"   dodaj komentarz
  transitions <KLUCZ>         dostępne przejścia
  move <KLUCZ> "<status>"     przenieś zadanie do statusu
  handle <KLUCZ>              obsłuż zadanie jak bot (status + komentarz)`;

/** Wykonuje komendę podaną w argumentach wiersza poleceń, a bez znanej komendy wypisuje pomoc. */
async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);
  const config: Config = loadConfig();
  const jira: JiraClient = createJiraClient(config);
  /** Zwraca argument o danym indeksie albo rzuca błąd z instrukcją użycia. */
  const need = (index: number, name: string): string => {
    const value: string | undefined = args[index];
    if (!value) throw new Error(`Brak argumentu: ${name}\n\n${USAGE}`);
    return value;
  };

  switch (command) {
    case 'me':
      console.log(await jira.getMyself());
      break;
    case 'issue': {
      const issue: JiraIssue = await jira.getIssue(need(0, 'KLUCZ'));
      console.log(
        `${issue.key}: ${issue.fields.summary} [${issue.fields.status?.name}] ` +
          `-> ${issue.fields.assignee?.displayName ?? 'nieprzypisane'}`,
      );
      break;
    }
    case 'search': {
      const issues: JiraIssue[] = await jira.searchIssues(need(0, 'JQL'));
      for (const issue of issues) {
        console.log(`${issue.key}  [${issue.fields.status?.name}]  ${issue.fields.summary}`);
      }
      console.log(`Razem: ${issues.length}`);
      break;
    }
    case 'assigned': {
      const issues: JiraIssue[] = await findBotIssues(jira, config);
      for (const issue of issues) {
        console.log(
          `${issue.key}  ${issue.fields.summary}  [${issue.fields.status?.name}]  ` +
            `-> ${issue.fields.assignee?.displayName}`,
        );
      }
      console.log(`Razem: ${issues.length}`);
      break;
    }
    case 'comment': {
      const result: { id: string } = await jira.addComment(need(0, 'KLUCZ'), need(1, 'tekst'));
      console.log(`Dodano komentarz id=${result.id}`);
      break;
    }
    case 'transitions':
      for (const t of await jira.getTransitions(need(0, 'KLUCZ'))) {
        console.log(`id=${t.id}  "${t.name}" -> "${t.to.name}"`);
      }
      break;
    case 'move': {
      const key: string = need(0, 'KLUCZ');
      await jira.transitionIssueToStatus(key, need(1, 'status'));
      console.log(`${key} przeniesione.`);
      break;
    }
    case 'handle': {
      const key: string = need(0, 'KLUCZ');
      const result: HandleIssueResult = await handleIssue(key, jira, config);
      console.log(
        result.outcome === 'handled'
          ? `${key}: obsłużone, komentarz id=${result.commentId}`
          : `${key}: pominięte (${result.reason})`,
      );
      break;
    }
    default:
      console.log(USAGE);
  }
}

main().catch((error: unknown) => {
  if (error instanceof JiraApiError) {
    const hint: string =
      error.kind === 'rate-limited' ? ` (spróbuj za ${error.retryAfterSeconds ?? '?'} s)` : '';
    console.error(`Błąd Jiry [${error.kind}]: ${error.message}${hint}`);
  } else {
    console.error(error instanceof Error ? error.message : error);
  }
  process.exit(1);
});
