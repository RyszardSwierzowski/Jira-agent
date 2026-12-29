import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config/env.js';
import { ClaudeEffort } from '../../src/claude/models/claude.model.js';
import { IssueType } from '../../src/jira/models/issue-type.model.js';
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

  it.each([
    { value: 'TASK', expected: [IssueType.Task] },
    { value: 'SUBTASK', expected: [IssueType.Subtask] },
    { value: ' TASK, SUBTASK,TASK ', expected: [IssueType.Task, IssueType.Subtask] },
  ])('zamienia ISSUE_TYPES="$value" na zbiór', ({ value, expected }) => {
    expect(loadConfig({ ...valid, ISSUE_TYPES: value }).ISSUE_TYPES).toEqual(new Set(expected));
  });

  it('bez ISSUE_TYPES wybiera oba rodzaje zadań', () => {
    expect(loadConfig(valid).ISSUE_TYPES).toEqual(new Set([IssueType.Task, IssueType.Subtask]));
  });

  it('ma domyślny model i effort Claude', () => {
    expect(loadConfig(valid)).toMatchObject({
      CLAUDE_MODEL: 'opus',
      CLAUDE_EFFORT: ClaudeEffort.Low,
    });
  });

  it.each(['', 'opus & calc', 'opus;ls', '$(id)', '--help', '"opus"'])(
    'odrzuca CLAUDE_MODEL="%s"',
    (value) => {
      expect(() => loadConfig({ ...valid, CLAUDE_MODEL: value })).toThrow(/CLAUDE_MODEL/);
    },
  );

  it('odrzuca nieznany effort', () => {
    expect(() => loadConfig({ ...valid, CLAUDE_EFFORT: 'huge' })).toThrow(/CLAUDE_EFFORT/);
  });

  it.each(['', ',', 'EPIC', 'TASK,EPIC'])('odrzuca ISSUE_TYPES="%s"', (value) => {
    expect(() => loadConfig({ ...valid, ISSUE_TYPES: value })).toThrow(/ISSUE_TYPES/);
  });
});
