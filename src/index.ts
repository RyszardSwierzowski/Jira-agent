import { describeError, describeResult } from './agent/describe-result.js';
import { handleBotIssues } from './agent/handle-bot-issues.js';
import { handleSelectedIssue } from './agent/handle-selected-issue.js';
import type { BotIssueResult } from './agent/models/handle-bot-issues.model.js';
import type { HandleIssueResult } from './agent/models/handle-issue.model.js';
import { parseIssueKey } from './agent/parse-issue-key.js';
import { writeComment } from './agent/write-comment.js';
import { writeJoke } from './agent/write-joke.js';
import { loadConfig } from './config/env.js';
import type { Config } from './config/models/env.model.js';
import { createJiraClient } from './jira/client.js';
import type { JiraClient, JiraUser } from './jira/models/client.model.js';

/**
 * Sprawdza konfigurację i połączenie z Jirą, a potem zmienia dane w Jirze jedną z dwóch niezależnych ścieżek:
 * z numerem zadania w argumencie obsługuje tylko to zadanie, a bez niego raz całą listę czekających zadań bota.
 * Rzuca błąd, gdy token nie należy do konta BOT_ACCOUNT_ID; nieudane zadania sygnalizuje kodem wyjścia 1.
 */
async function main(): Promise<void> {
  const args: string[] = process.argv.slice(2);
  // Przed walidacją, żeby błędny argument też był w logu; JSON pokazuje puste wartości i znaki specjalne.
  console.log(`Argumenty wejściowe (${args.length}): ${JSON.stringify(args)}`);
  const selectedKey: string | undefined = parseIssueKey(args[0]);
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

  if (selectedKey) {
    const result: HandleIssueResult = await handleSelectedIssue(selectedKey, jira, config, (key) =>
      writeJoke(key, config),
    );
    console.log(describeResult({ key: selectedKey, ...result }));
    return;
  }

  const results: BotIssueResult[] = await handleBotIssues(jira, config, (issue) =>
    writeComment(issue, config),
  );
  if (results.some((result) => result.outcome === 'failed')) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(describeError(error));
  process.exit(1);
});
