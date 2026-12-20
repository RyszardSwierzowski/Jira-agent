import { textToAdf } from './adf.js';
import { kindFromStatus } from './errors.js';
import type {
  JiraConfig,
  JiraIssue,
  JiraTransition,
  JiraUser,
  SearchOptions,
  SearchPage,
} from './models/client.model.js';
import { JiraApiError } from './models/errors.model.js';

const PAGE_SIZE: number = 50;

export function createJiraClient(config: JiraConfig, fetchImpl: typeof fetch = fetch) {
  const authorization: string =
    'Basic ' + Buffer.from(`${config.JIRA_EMAIL}:${config.JIRA_API_TOKEN}`).toString('base64');

  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const response: Response = await fetchImpl(`${config.JIRA_BASE_URL}/rest/api/3${path}`, {
      method,
      headers: {
        Authorization: authorization,
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    if (!response.ok) {
      const retryAfter: number = Number(response.headers.get('retry-after'));
      throw new JiraApiError(
        `Jira ${method} ${path} -> HTTP ${response.status}`,
        response.status,
        kindFromStatus(response.status),
        Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
      );
    }

    // 204 No Content (np. po transition) nie ma ciała.
    if (response.status === 204) return undefined as T;
    const text: string = await response.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  return {
    getMyself: () => request<JiraUser>('GET', '/myself'),

    getIssue: (key: string) =>
      request<JiraIssue>(
        'GET',
        `/issue/${encodeURIComponent(key)}?fields=summary,description,status,assignee`,
      ),

    /** Wyszukiwanie przez `/search/jql` (stary `/search` wycofano), z paginacją tokenem. */
    async searchIssues(jql: string, options: SearchOptions = {}): Promise<JiraIssue[]> {
      const { fields = ['summary', 'status', 'assignee'], limit = 100 } = options;
      const issues: JiraIssue[] = [];
      let nextPageToken: string | undefined;

      while (issues.length < limit) {
        const page: SearchPage = await request<SearchPage>('POST', '/search/jql', {
          jql,
          fields,
          maxResults: Math.min(PAGE_SIZE, limit - issues.length),
          ...(nextPageToken ? { nextPageToken } : {}),
        });
        issues.push(...page.issues);
        nextPageToken = page.nextPageToken;
        if (!nextPageToken) break;
      }
      return issues;
    },

    addComment: (key: string, text: string) =>
      request<{ id: string }>('POST', `/issue/${encodeURIComponent(key)}/comment`, {
        body: textToAdf(text),
      }),

    async getTransitions(key: string): Promise<JiraTransition[]> {
      const result: { transitions: JiraTransition[] } = await request<{
        transitions: JiraTransition[];
      }>('GET', `/issue/${encodeURIComponent(key)}/transitions`);
      return result.transitions;
    },

    /** Zmiana statusu = wykonanie transition po jego id (nie wpisanie nazwy statusu). */
    async transitionIssue(key: string, transitionId: string): Promise<void> {
      await request<void>('POST', `/issue/${encodeURIComponent(key)}/transitions`, {
        transition: { id: transitionId },
      });
    },

    /** Wygoda: znajdź transition prowadzący do statusu o danej nazwie i wykonaj go. */
    async transitionIssueToStatus(key: string, statusName: string): Promise<void> {
      const transitions: JiraTransition[] = await this.getTransitions(key);
      const wanted: string = statusName.toLowerCase();
      const transition: JiraTransition | undefined = transitions.find(
        (t) => t.to.name.toLowerCase() === wanted,
      );
      if (!transition) {
        const available: string = transitions.map((t) => `"${t.to.name}"`).join(', ') || 'brak';
        throw new Error(
          `${key}: brak przejścia do statusu "${statusName}". Dostępne statusy docelowe: ${available}`,
        );
      }
      await this.transitionIssue(key, transition.id);
    },
  };
}
