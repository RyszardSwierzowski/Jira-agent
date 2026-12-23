/** Zwalidowana konfiguracja aplikacji ze zmiennych środowiskowych. */
export interface Config {
  JIRA_BASE_URL: string;
  JIRA_EMAIL: string;
  JIRA_API_TOKEN: string;
  BOT_ACCOUNT_ID: string;
  TRIGGER_STATUS: string;
  TARGET_STATUS: string;
}
