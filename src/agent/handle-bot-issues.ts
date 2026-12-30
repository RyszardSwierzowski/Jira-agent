import type { JiraIssue } from '../models/jira/client.model.js';
import { describeResult } from './describe-result.js';
import { findBotIssues } from './find-bot-issues.js';
import { formatIssue } from './format-issue.js';
import { handleIssue } from './handle-issue.js';
import type {
  BotIssueResult,
  HandleBotIssuesConfig,
  HandleBotIssuesJira,
} from '../models/agent/handle-bot-issues.model.js';
import type { CommentWriter } from '../models/agent/handle-issue.model.js';

/**
 * Wypisuje zadania bota i obsługuje je po kolei; błąd jednego zadania nie przerywa pozostałych.
 * Postęp na bieżąco przekazuje do `log`, domyślnie do konsoli.
 */
export async function handleBotIssues(
  jira: HandleBotIssuesJira,
  config: HandleBotIssuesConfig,
  writeComment: CommentWriter,
  log: (message: string) => void = console.log,
): Promise<BotIssueResult[]> {
  const issues: JiraIssue[] = await findBotIssues(jira, config);
  const types: string = [...config.ISSUE_TYPES].join(', ');
  log(`Zadania bota (${types}) w statusie "${config.TRIGGER_STATUS}": ${issues.length}`);
  for (const issue of issues) log(formatIssue(issue));

  const results: BotIssueResult[] = [];
  for (const { key } of issues) {
    log(`${key}: rozpoczynam obsługę`);
    let result: BotIssueResult;
    try {
      result = { key, ...(await handleIssue(key, jira, config, writeComment, log)) };
    } catch (error) {
      result = { key, outcome: 'failed', error };
    }
    log(describeResult(result));
    results.push(result);
  }
  return results;
}
