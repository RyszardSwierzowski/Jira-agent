import { describe, expect, it, vi, type Mock } from 'vitest';
import type { Config } from '../../src/models/config/env.model.js';
import { createJiraClient } from '../../src/jira/client.js';
import type { AdfDoc } from '../../src/models/jira/adf.model.js';
import type { JiraIssue } from '../../src/models/jira/client.model.js';
import { JiraApiError } from '../../src/models/jira/errors.model.js';
import { HttpStatus } from '../../src/models/jira/http.model.js';

const config: Pick<Config, 'JIRA_BASE_URL' | 'JIRA_EMAIL' | 'JIRA_API_TOKEN'> = {
  JIRA_BASE_URL: 'https://example.atlassian.net',
  JIRA_EMAIL: 'bot@example.com',
  JIRA_API_TOKEN: 'secret',
};

/** Buduje odpowiedź HTTP z treścią JSON (domyślnie status 200). */
function json(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), { status: 200, ...init });
}

/** Tworzy klienta z atrapą `fetch`, która zwraca kolejno podane odpowiedzi. */
function setup(...responses: Response[]) {
  const fetchMock: Mock<typeof fetch> = vi.fn<typeof fetch>();
  for (const response of responses) fetchMock.mockResolvedValueOnce(response);
  return { fetchMock, jira: createJiraClient(config, fetchMock) };
}

/** Zwraca URL i opcje wskazanego wywołania atrapy `fetch`. */
function call(fetchMock: ReturnType<typeof setup>['fetchMock'], index = 0) {
  const [url, init] = fetchMock.mock.calls[index]!;
  return { url: String(url), init: init as RequestInit };
}

describe('jira client', () => {
  it('wysyła Basic Auth i woła /myself', async () => {
    const { fetchMock, jira } = setup(json({ accountId: 'a', displayName: 'Bot', active: true }));
    await jira.getMyself();
    const { url, init } = call(fetchMock);
    expect(url).toBe('https://example.atlassian.net/rest/api/3/myself');
    const expected: string = 'Basic ' + Buffer.from('bot@example.com:secret').toString('base64');
    expect((init.headers as Record<string, string>).Authorization).toBe(expected);
  });

  it.each([
    { status: HttpStatus.Unauthorized, kind: 'unauthorized' },
    { status: HttpStatus.Forbidden, kind: 'forbidden' },
    { status: HttpStatus.NotFound, kind: 'not-found' },
    { status: HttpStatus.InternalServerError, kind: 'other' },
    { status: HttpStatus.fromCode(502), kind: 'other' }, // spoza stałych HttpStatus
  ])('mapuje HTTP $status.code na $kind', async ({ status, kind }) => {
    const { jira } = setup(new Response('', { status: status.code }));
    await expect(jira.getIssue('JAT-1')).rejects.toMatchObject({ status, kind });
  });

  it('przy 429 odczytuje Retry-After', async () => {
    const { jira } = setup(
      new Response('', {
        status: HttpStatus.TooManyRequests.code,
        headers: { 'retry-after': '30' },
      }),
    );
    const error: unknown = await jira.getMyself().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(JiraApiError);
    expect(error).toMatchObject({ kind: 'rate-limited', retryAfterSeconds: 30 });
  });

  it.each([new Response('', { status: 200 }), new Response(null, { status: 204 })])(
    'zgłasza pustą odpowiedź (HTTP $status), gdy oczekuje danych',
    async (response) => {
      const { jira } = setup(response);
      await expect(jira.getIssue('JAT-1')).rejects.toThrow(/pusta odpowiedź/);
    },
  );

  it('wysyła komentarz w formacie ADF', async () => {
    const { fetchMock, jira } = setup(json({ id: '10001' }, { status: 201 }));
    await jira.addComment('JAT-1', 'linia 1\nlinia 2');
    const { url, init } = call(fetchMock);
    expect(url).toContain('/issue/JAT-1/comment');
    const body: { body: { type: string; content: unknown[] } } = JSON.parse(init.body as string);
    expect(body.body.type).toBe('doc');
    expect(body.body.content).toHaveLength(2);
  });

  it('updateComment podmienia treść komentarza o podanym id', async () => {
    const { fetchMock, jira } = setup(json({ id: '10001' }));
    const body: AdfDoc = { type: 'doc', version: 1, content: [{ type: 'paragraph' }] };
    await jira.updateComment('JAT-1', '10001', body);
    const { url, init } = call(fetchMock);
    expect(url).toBe('https://example.atlassian.net/rest/api/3/issue/JAT-1/comment/10001');
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body as string)).toEqual({ body });
  });

  it('getStatuses pobiera statusy z /status', async () => {
    const { fetchMock, jira } = setup(json([{ id: '10000', name: 'Do zrobienia' }]));
    expect(await jira.getStatuses()).toEqual([{ id: '10000', name: 'Do zrobienia' }]);
    expect(call(fetchMock).url).toBe('https://example.atlassian.net/rest/api/3/status');
  });

  it('paginuje /search/jql przez nextPageToken', async () => {
    const { fetchMock, jira } = setup(
      json({ issues: [{ key: 'JAT-1' }], nextPageToken: 'tok' }),
      json({ issues: [{ key: 'JAT-2' }] }),
    );
    const issues: JiraIssue[] = await jira.searchIssues('assignee = currentUser()');
    expect(issues.map((i) => i.key)).toEqual(['JAT-1', 'JAT-2']);
    expect(JSON.parse(call(fetchMock, 1).init.body as string).nextPageToken).toBe('tok');
  });

  it('transitionIssueToStatus znajduje przejście po nazwie statusu docelowego i obsługuje 204', async () => {
    const { fetchMock, jira } = setup(
      json({ transitions: [{ id: '21', name: 'Start', to: { name: 'In Progress' } }] }),
      new Response(null, { status: 204 }),
    );
    await jira.transitionIssueToStatus('JAT-1', 'in progress');
    expect(JSON.parse(call(fetchMock, 1).init.body as string)).toEqual({
      transition: { id: '21' },
    });
  });

  it('transitionIssueToStatus zgłasza dostępne statusy, gdy nie ma przejścia', async () => {
    const { jira } = setup(
      json({ transitions: [{ id: '31', name: 'Finish', to: { name: 'Done' } }] }),
    );
    await expect(jira.transitionIssueToStatus('JAT-1', 'Review')).rejects.toThrow(/"Done"/);
  });
});
