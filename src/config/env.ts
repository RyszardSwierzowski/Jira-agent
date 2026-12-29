import { z } from 'zod';
import { JiraStatus } from '../jira/models/status.model.js';
import type { Config } from './models/env.model.js';

const schema: z.ZodType<Config, unknown> = z
  .object({
    JIRA_BASE_URL: z.url().transform((url) => url.replace(/\/+$/, '')),
    JIRA_EMAIL: z.email(),
    JIRA_API_TOKEN: z.string().min(1),
    BOT_ACCOUNT_ID: z.string().min(1),
    TRIGGER_STATUS: z.enum(JiraStatus),
    TARGET_STATUS: z.enum(JiraStatus),
  })
  // Zmiana statusu chroni przed ponowną obsługą zadania, więc statusy muszą się różnić.
  .refine((c) => c.TRIGGER_STATUS !== c.TARGET_STATUS, {
    path: ['TARGET_STATUS'],
    message: 'musi być inny niż TRIGGER_STATUS',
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
