import {
  describeError,
  handleBotIssues,
  handleSelectedIssue,
  logResult,
  parseIssueKey,
  validateAccountId,
  writeComment,
  writeJoke,
} from './agent/agent-service.js';
import type { BotIssueResult, HandleIssueResult } from './models/agent/agent-service.model.js';
import { loadConfig } from './config/env.js';
import type { Config } from './models/config/env.model.js';
import { createJiraClient } from './jira/client.js';
import type { JiraClient, JiraUser } from './models/jira/client.model.js';
import type { Logger } from './models/utils/utils.model.js';
import { createLogger } from './utils/utils.js';

const logger: Logger = createLogger();

/**
 * Sprawdza konfigurację i połączenie z Jirą, a potem zmienia dane w Jirze jedną z dwóch niezależnych ścieżek:
 * z numerem zadania w argumencie obsługuje tylko to zadanie, a bez niego raz całą listę czekających zadań bota.
 * Rzuca błąd, gdy token nie należy do konta BOT_ACCOUNT_ID; nieudane zadania sygnalizuje kodem wyjścia 1.
 */
async function main(): Promise<void> {
  const args: string[] = process.argv.slice(2);
  // Przed walidacją, żeby błędny argument też był w logu; JSON pokazuje puste wartości i znaki specjalne.
  logger.info(`Argumenty wejściowe (${args.length}): ${JSON.stringify(args)}`);
  const selectedKey: string | undefined = parseIssueKey(args[0]);
  const config: Config = loadConfig();
  const jira: JiraClient = createJiraClient(config);
  const me: JiraUser = await jira.getMyself();
  logger.info(`Zalogowano jako ${me.displayName} (${me.accountId}), aktywne: ${me.active}`);

  validateAccountId(me.accountId, config.BOT_ACCOUNT_ID);
  logger.info('BOT_ACCOUNT_ID zgodne z kontem tokenu.');

  if (selectedKey) {
    const result: HandleIssueResult = await handleSelectedIssue(selectedKey, jira, config, (key) =>
      writeJoke(key, config),
    );
    logResult({ key: selectedKey, ...result }, logger);
    return;
  }

  const results: BotIssueResult[] = await handleBotIssues(jira, config, (issue) =>
    writeComment(issue, config),
  );
  if (results.some((result) => result.outcome === 'failed')) process.exitCode = 1;
}

main().catch((error: unknown) => {
  logger.error(describeError(error));
  process.exit(1);
});
