import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config/env.js';
import { ClaudeEffort, ClaudeModel } from '../../src/models/claude/claude.model.js';
import { IssueType } from '../../src/models/jira/issue-type.model.js';
import { JiraStatus } from '../../src/models/jira/status.model.js';

const valid: Record<string, string> = {
  JIRA_BASE_URL: 'https://example.atlassian.net/',
  JIRA_EMAIL: 'bot@example.com',
  JIRA_API_TOKEN: 'secret',
  BOT_ACCOUNT_ID: '712020:abc',
  TRIGGER_STATUS: JiraStatus.ToDo,
  TARGET_STATUS: JiraStatus.InReview,
  CLAUDE_MODEL: ClaudeModel.Opus,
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

  it.each(['TRIGGER_STATUS', 'TARGET_STATUS'])('odrzuca %s równy "W toku"', (name) => {
    expect(() => loadConfig({ ...valid, [name]: JiraStatus.InProgress })).toThrow(
      new RegExp(`${name}: nie może być`),
    );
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

  it('wymaga jawnego wskazania modelu Claude', () => {
    expect(() => loadConfig({ ...valid, CLAUDE_MODEL: undefined })).toThrow(
      /CLAUDE_MODEL: podaj model Claude/,
    );
  });

  it('ma domyślny effort Claude', () => {
    expect(loadConfig(valid).CLAUDE_EFFORT).toBe(ClaudeEffort.Low);
  });

  it.each(Object.values(ClaudeModel))('przyjmuje model %s', (value) => {
    expect(loadConfig({ ...valid, CLAUDE_MODEL: value }).CLAUDE_MODEL).toBe(value);
  });

  it.each(['', 'opus', 'claude-opus-5-6 & calc'])('odrzuca CLAUDE_MODEL="%s"', (value) => {
    expect(() => loadConfig({ ...valid, CLAUDE_MODEL: value })).toThrow(/CLAUDE_MODEL/);
  });

  it('odrzuca nieznany effort', () => {
    expect(() => loadConfig({ ...valid, CLAUDE_EFFORT: 'huge' })).toThrow(/CLAUDE_EFFORT/);
  });

  it.each(['', ',', 'EPIC', 'TASK,EPIC'])('odrzuca ISSUE_TYPES="%s"', (value) => {
    expect(() => loadConfig({ ...valid, ISSUE_TYPES: value })).toThrow(/ISSUE_TYPES/);
  });
});
