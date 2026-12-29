import { findBotIssues } from './agent/find-bot-issues.js';
import { formatIssue } from './agent/format-issue.js';
import { loadConfig } from './config/env.js';
import type { Config } from './config/models/env.model.js';
import { createJiraClient } from './jira/client.js';
import type { JiraClient, JiraIssue, JiraUser } from './jira/models/client.model.js';

/**
 * Sprawdza konfigurację i połączenie z Jirą, a potem jednorazowo wypisuje zadania bota czekające na obsługę.
 * Rzuca błąd, gdy token nie należy do konta BOT_ACCOUNT_ID.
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

  const issues: JiraIssue[] = await findBotIssues(jira, config);
  const types: string = [...config.ISSUE_TYPES].join(', ');
  console.log(`Zadania bota (${types}) w statusie "${config.TRIGGER_STATUS}": ${issues.length}`);
  for (const issue of issues) console.log(formatIssue(issue));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
