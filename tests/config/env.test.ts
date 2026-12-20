import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config/env.js';

const valid: Record<string, string> = {
  JIRA_BASE_URL: 'https://example.atlassian.net/',
  JIRA_EMAIL: 'bot@example.com',
  JIRA_API_TOKEN: 'secret',
  BOT_ACCOUNT_ID: '712020:abc',
  TRIGGER_STATUS: 'To Do',
  TARGET_STATUS: 'In Progress',
};

describe('loadConfig', () => {
  it('parsuje poprawną konfigurację i obcina końcowy "/"', () => {
    expect(loadConfig(valid).JIRA_BASE_URL).toBe('https://example.atlassian.net');
  });

  it('zgłasza brakujące zmienne', () => {
    expect(() => loadConfig({})).toThrow(/JIRA_API_TOKEN/);
  });
});
