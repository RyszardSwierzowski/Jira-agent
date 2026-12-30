import { describeError } from './agent/describe-result.js';
import { handleBotIssues } from './agent/handle-bot-issues.js';
import type { BotIssueResult } from './agent/models/handle-bot-issues.model.js';
import { writeComment } from './agent/write-comment.js';
import { loadConfig } from './config/env.js';
import type { Config } from './config/models/env.model.js';
import { createJiraClient } from './jira/client.js';
import type { JiraClient, JiraUser } from './jira/models/client.model.js';

/**
 * Sprawdza konfigurację i połączenie z Jirą, a potem raz obsługuje czekające zadania bota (zmienia dane w Jirze).
 * Rzuca błąd, gdy token nie należy do konta BOT_ACCOUNT_ID; nieudane zadania sygnalizuje kodem wyjścia 1.
 */
async function main(): Promise<void> {
  const config: Config = loadConfig();
  const jira: JiraClient = createJiraClient(config);
  const me: JiraUser = await jira.getMyself();
  console.log(`Zalogowano jako ${me.displayName} (${me.accountId}), aktywne: ${me.active}`);

  if (me.accountId !== config.BOT_ACCOUNT_ID) {
    throw new Error(
      `BOT_ACCOUNT_ID z .env (${config.BOT_ACCOUNT_ID}) nie zgadza się z kontem tokenu (${me.accountId})`,
    );
  }
  console.log('BOT_ACCOUNT_ID zgodne z kontem tokenu.');

  const results: BotIssueResult[] = await handleBotIssues(jira, config, (issue) =>
    writeComment(issue, config),
  );
  if (results.some((result) => result.outcome === 'failed')) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(describeError(error));
  process.exit(1);
});
