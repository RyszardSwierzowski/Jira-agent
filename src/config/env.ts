import { z } from 'zod';
import { ClaudeEffort, ClaudeModel } from '../models/claude/claude.model.js';
import { IssueType } from '../models/jira/issue-type.model.js';
import { JiraStatus } from '../models/jira/status.model.js';
import type { Config } from '../models/config/env.model.js';

const schema: z.ZodType<Config, unknown> = z
  .object({
    JIRA_BASE_URL: z.url().transform((url) => url.replace(/\/+$/, '')),
    JIRA_EMAIL: z.email(),
    JIRA_API_TOKEN: z.string().min(1),
    BOT_ACCOUNT_ID: z.string().min(1),
    TRIGGER_STATUS: z.enum(JiraStatus),
    TARGET_STATUS: z.enum(JiraStatus),
    // Lista po przecinku; brak zmiennej oznacza oba rodzaje zadań.
    ISSUE_TYPES: z
      .string()
      .default(Object.values(IssueType).join(','))
      .transform((list) =>
        list
          .split(',')
          .map((item) => item.trim())
          .filter((item) => item !== ''),
      )
      .pipe(z.array(z.enum(IssueType)).min(1, 'podaj TASK, SUBTASK albo oba po przecinku'))
      .transform((types) => new Set(types)),
    // Bez wartości domyślnej: model trzeba wskazać jawnie.
    CLAUDE_MODEL: z.enum(
      ClaudeModel,
      `podaj model Claude: ${Object.values(ClaudeModel).join(', ')}`,
    ),
    CLAUDE_EFFORT: z.enum(ClaudeEffort).default(ClaudeEffort.Low),
  })
  // Zmiana statusu chroni przed ponowną obsługą zadania, więc statusy muszą się różnić.
  .refine((c) => c.TRIGGER_STATUS !== c.TARGET_STATUS, {
    path: ['TARGET_STATUS'],
    message: 'musi być inny niż TRIGGER_STATUS',
  })
  // „W toku” bot ustawia sam na czas pracy.
  .refine((c) => c.TRIGGER_STATUS !== JiraStatus.InProgress, {
    path: ['TRIGGER_STATUS'],
    message: `nie może być "${JiraStatus.InProgress}", bo bot ustawia go na czas pracy`,
  })
  .refine((c) => c.TARGET_STATUS !== JiraStatus.InProgress, {
    path: ['TARGET_STATUS'],
    message: `nie może być "${JiraStatus.InProgress}", bo bot ustawia go na czas pracy`,
  });

/** Wczytuje i waliduje konfigurację; rzuca błąd z listą wszystkich niepoprawnych zmiennych. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const result: z.ZodSafeParseResult<Config> = schema.safeParse(env);
  if (!result.success) {
    const problems: string = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Nieprawidłowa konfiguracja (.env):\n${problems}`);
  }
  return result.data;
}
