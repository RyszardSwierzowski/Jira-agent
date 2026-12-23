import { loadConfig } from './config/env.js';
import type { Config } from './config/models/env.model.js';
import { createJiraClient } from './jira/client.js';
import type { JiraUser } from './jira/models/client.model.js';

/** Sprawdza konfigurację i połączenie z Jirą; rzuca błąd, gdy token nie należy do konta BOT_ACCOUNT_ID. */
async function main(): Promise<void> {
  const config: Config = loadConfig();
  const me: JiraUser = await createJiraClient(config).getMyself();
  console.log(`Zalogowano jako ${me.displayName} (${me.accountId}), aktywne: ${me.active}`);

  if (me.accountId !== config.BOT_ACCOUNT_ID) {
    throw new Error(
      `BOT_ACCOUNT_ID z .env (${config.BOT_ACCOUNT_ID}) nie zgadza się z kontem tokenu (${me.accountId})`,
    );
  }
  console.log('BOT_ACCOUNT_ID zgodne z kontem tokenu.');
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
