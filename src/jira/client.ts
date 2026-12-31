import { textToAdf } from './adf.js';
import { kindFromStatus } from './errors.js';
import type { AdfDoc } from '../models/jira/adf.model.js';
import type {
  JiraConfig,
  JiraIssue,
  JiraStatusInfo,
  JiraTransition,
  JiraUser,
  SearchPage,
} from '../models/jira/client.model.js';
import { JiraApiError } from '../models/jira/errors.model.js';
import { HttpStatus } from '../models/jira/http.model.js';
import { getNumberOrUndefined } from '../utils/utils.js';

const PAGE_SIZE: number = 50;
const SEARCH_LIMIT: number = 100;
const SEARCH_FIELDS: string[] = ['summary', 'status', 'assignee'];

/** Tworzy klienta Jira Cloud REST API v3; `fetchImpl` pozwala podmienić `fetch` w testach. */
export function createJiraClient(config: JiraConfig, fetchImpl: typeof fetch = fetch) {
  const authorization: string =
    'Basic ' + Buffer.from(`${config.JIRA_EMAIL}:${config.JIRA_API_TOKEN}`).toString('base64');

  /** Wysyła uwierzytelnione żądanie; przy statusie spoza 2xx rzuca `JiraApiError`. */
  async function send(method: string, path: string, body?: unknown): Promise<Response> {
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
      const status: HttpStatus = HttpStatus.fromCode(response.status);
      const retryAfter: number | undefined = getNumberOrUndefined(
        response.headers.get('retry-after'),
      );
      throw new JiraApiError(
        `Jira ${method} ${path} -> HTTP ${status.code} (${status.description})`,
        status,
        kindFromStatus(status),
        retryAfter !== undefined && retryAfter > 0 ? retryAfter : undefined,
      );
    }

    return response;
  }

  /** Wysyła żądanie, które zwraca dane, i odczytuje z odpowiedzi JSON; rzuca błąd, gdy jest pusta. */
  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const response: Response = await send(method, path, body);
    const responseText: string = await response.text();
    if (!responseText) {
      throw new Error(`Jira ${method} ${path} -> HTTP ${response.status}: pusta odpowiedź`);
    }
    return JSON.parse(responseText) as T;
  }

  return {
    /** Pobiera konto, do którego należy token. */
    getMyself: () => request<JiraUser>('GET', '/myself'),

    /** Pobiera zadanie po kluczu (tytuł, status, rodzaj, osoba przypisana). */
    getIssue: (key: string) =>
      request<JiraIssue>(
        'GET',
        `/issue/${encodeURIComponent(key)}?fields=summary,status,issuetype,assignee`,
      ),

    /** Pobiera statusy ze wszystkich projektów widocznych dla bota. */
    getStatuses: () => request<JiraStatusInfo[]>('GET', '/status'),

    /** Wyszukuje zadania przez `/search/jql` (stary `/search` wycofano), strona po stronie, najwyżej 100. */
    async searchIssues(jql: string): Promise<JiraIssue[]> {
      const issues: JiraIssue[] = [];
      let nextPageToken: string | undefined;

      while (issues.length < SEARCH_LIMIT) {
        const page: SearchPage = await request<SearchPage>('POST', '/search/jql', {
          jql,
          fields: SEARCH_FIELDS,
          maxResults: Math.min(PAGE_SIZE, SEARCH_LIMIT - issues.length),
          ...(nextPageToken ? { nextPageToken } : {}),
        });
        issues.push(...page.issues);
        nextPageToken = page.nextPageToken;
        if (!nextPageToken) break;
      }
      return issues;
    },

    /** Dodaje do zadania komentarz ze zwykłego tekstu (zamienianego na ADF). */
    addComment: (key: string, text: string) =>
      request<{ id: string }>('POST', `/issue/${encodeURIComponent(key)}/comment`, {
        body: textToAdf(text),
      }),

    /** Zastępuje całą treść komentarza dokumentem ADF; poprzednia treść znika, jeśli nie ma jej w `body`. */
    updateComment: (key: string, commentId: string, body: AdfDoc) =>
      request<{ id: string }>(
        'PUT',
        `/issue/${encodeURIComponent(key)}/comment/${encodeURIComponent(commentId)}`,
        { body },
      ),

    /** Pobiera przejścia dostępne dla zadania w jego obecnym statusie. */
    async getTransitions(key: string): Promise<JiraTransition[]> {
      const result: { transitions: JiraTransition[] } = await request<{
        transitions: JiraTransition[];
      }>('GET', `/issue/${encodeURIComponent(key)}/transitions`);
      return result.transitions;
    },

    /** Zmienia status, wykonując przejście o podanym id (API nie przyjmuje nazwy statusu). */
    async transitionIssue(key: string, transitionId: string): Promise<void> {
      // Jira odpowiada 204 bez treści, więc nie ma czego odczytywać.
      await send('POST', `/issue/${encodeURIComponent(key)}/transitions`, {
        transition: { id: transitionId },
      });
    },

    /** Przenosi zadanie do statusu o danej nazwie; rzuca błąd, gdy nie ma do niego przejścia. */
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
