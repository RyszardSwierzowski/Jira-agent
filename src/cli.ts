import {
  describeError,
  findBotIssues,
  formatIssue,
  handleBotIssues,
  handleIssue,
  logResult,
  writeComment,
} from './agent/agent-service.js';
import type {
  BotIssueResult,
  CommentWriter,
  HandleIssueResult,
} from './models/agent/agent-service.model.js';
import { loadConfig } from './config/env.js';
import type { Config } from './models/config/env.model.js';
import { createJiraClient } from './jira/client.js';
import type { JiraClient, JiraIssue } from './models/jira/client.model.js';
import type { Logger } from './models/utils/utils.model.js';
import { createLogger } from './utils/utils.js';

const logger: Logger = createLogger();

/** Instrukcja użycia z listą komend; wypisywana bez znanej komendy i dołączana do błędu o brakującym argumencie. */
const USAGE: string = `Użycie: npm run cli -- <komenda> [argumenty]
  me                          dane konta bota
  issue <KLUCZ>               podgląd zadania
  search "<JQL>"              wyszukiwanie zadań
  assigned                    zadania bota czekające na obsługę
  comment <KLUCZ> "<tekst>"   dodaj komentarz
  transitions <KLUCZ>         dostępne przejścia
  move <KLUCZ> "<status>"     przenieś zadanie do statusu
  handle <KLUCZ>              obsłuż zadanie jak bot (status + komentarz Claude)
  handle-all                  obsłuż wszystkie zadania z listy "assigned"`;

/** Wykonuje komendę podaną w argumentach wiersza poleceń, a bez znanej komendy wypisuje pomoc. */
async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);
  const config: Config = loadConfig();
  const jira: JiraClient = createJiraClient(config);
  const commentWriter: CommentWriter = (issue) => writeComment(issue, config);
  /** Zwraca argument o danym indeksie albo rzuca błąd z instrukcją użycia. */
  const need = (index: number, name: string): string => {
    const value: string | undefined = args[index];
    if (!value) throw new Error(`Brak argumentu: ${name}\n\n${USAGE}`);
    return value;
  };

  switch (command) {
    case 'me':
      logger.info(JSON.stringify(await jira.getMyself(), null, 2));
      break;
    case 'issue': {
      const issue: JiraIssue = await jira.getIssue(need(0, 'KLUCZ'));
      logger.info(
        `${issue.key}: ${issue.fields.summary} [${issue.fields.status?.name}] ` +
          `-> ${issue.fields.assignee?.displayName ?? 'nieprzypisane'}`,
      );
      break;
    }
    case 'search': {
      const issues: JiraIssue[] = await jira.searchIssues(need(0, 'JQL'));
      for (const issue of issues) {
        logger.info(`${issue.key}  [${issue.fields.status?.name}]  ${issue.fields.summary}`);
      }
      logger.info(`Razem: ${issues.length}`);
      break;
    }
    case 'assigned': {
      const issues: JiraIssue[] = await findBotIssues(jira, config);
      for (const issue of issues) logger.info(formatIssue(issue));
      logger.info(`Razem: ${issues.length}`);
      break;
    }
    case 'comment': {
      const result: { id: string } = await jira.addComment(need(0, 'KLUCZ'), need(1, 'tekst'));
      logger.info(`Dodano komentarz id=${result.id}`);
      break;
    }
    case 'transitions':
      for (const t of await jira.getTransitions(need(0, 'KLUCZ'))) {
        logger.info(`id=${t.id}  "${t.name}" -> "${t.to.name}"`);
      }
      break;
    case 'move': {
      const key: string = need(0, 'KLUCZ');
      await jira.transitionIssueToStatus(key, need(1, 'status'));
      logger.info(`${key} przeniesione.`);
      break;
    }
    case 'handle': {
      const key: string = need(0, 'KLUCZ');
      const result: HandleIssueResult = await handleIssue(key, jira, config, commentWriter);
      logResult({ key, ...result }, logger);
      break;
    }
    case 'handle-all': {
      const results: BotIssueResult[] = await handleBotIssues(jira, config, commentWriter);
      if (results.some((result) => result.outcome === 'failed')) process.exitCode = 1;
      break;
    }
    default:
      logger.info(USAGE);
  }
}

main().catch((error: unknown) => {
  logger.error(describeError(error));
  process.exit(1);
});
