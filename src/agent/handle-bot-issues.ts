import type { JiraIssue } from '../jira/models/client.model.js';
import { findBotIssues } from './find-bot-issues.js';
import { handleIssue } from './handle-issue.js';
import type {
  BotIssueResult,
  HandleBotIssuesConfig,
  HandleBotIssuesJira,
} from './models/handle-bot-issues.model.js';
import type { CommentWriter } from './models/handle-issue.model.js';

/** Obsługuje po kolei wszystkie zadania bota z listy; błąd jednego zadania nie przerywa pozostałych. */
export async function handleBotIssues(
  jira: HandleBotIssuesJira,
  config: HandleBotIssuesConfig,
  writeComment: CommentWriter,
): Promise<BotIssueResult[]> {
  const issues: JiraIssue[] = await findBotIssues(jira, config);
  const results: BotIssueResult[] = [];
  for (const { key } of issues) {
    try {
      results.push({ key, ...(await handleIssue(key, jira, config, writeComment)) });
    } catch (error) {
      results.push({ key, outcome: 'failed', error });
    }
  }
  return results;
}
