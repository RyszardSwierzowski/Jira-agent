import { loadConfig } from './config/env.js';
import { createJiraClient } from './jira/client.js';
import type { JiraClient, JiraIssue } from './jira/models/client.model.js';
import { JiraApiError } from './jira/models/errors.model.js';

const USAGE: string = `Użycie: npm run cli -- <komenda> [argumenty]
  me                          dane konta bota
  issue <KLUCZ>               podgląd zadania
  search "<JQL>"              wyszukiwanie zadań
  comment <KLUCZ> "<tekst>"   dodaj komentarz
  transitions <KLUCZ>         dostępne przejścia
  move <KLUCZ> "<status>"     przenieś zadanie do statusu`;

/** Wykonuje komendę podaną w argumentach wiersza poleceń, a bez znanej komendy wypisuje pomoc. */
async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);
  const jira: JiraClient = createJiraClient(loadConfig());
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
