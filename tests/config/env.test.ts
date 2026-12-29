import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config/env.js';
import { JiraStatus } from '../../src/jira/models/status.model.js';

const valid: Record<string, string> = {
  JIRA_BASE_URL: 'https://example.atlassian.net/',
  JIRA_EMAIL: 'bot@example.com',
  JIRA_API_TOKEN: 'secret',
  BOT_ACCOUNT_ID: '712020:abc',
  TRIGGER_STATUS: JiraStatus.ToDo,
  TARGET_STATUS: JiraStatus.InProgress,
};

describe('loadConfig', () => {
  it('parsuje poprawną konfigurację i obcina końcowy "/"', () => {
    expect(loadConfig(valid).JIRA_BASE_URL).toBe('https://example.atlassian.net');
  });

  it('zgłasza brakujące zmienne', () => {
    expect(() => loadConfig({})).toThrow(/JIRA_API_TOKEN/);
  });

  it('odrzuca taki sam status wyzwalający i docelowy', () => {
    expect(() => loadConfig({ ...valid, TARGET_STATUS: JiraStatus.ToDo })).toThrow(/TARGET_STATUS/);
  });

  it('odrzuca status spoza enuma JiraStatus', () => {
    expect(() => loadConfig({ ...valid, TRIGGER_STATUS: 'To Do' })).toThrow(/TRIGGER_STATUS/);
  });
});
