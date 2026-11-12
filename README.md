# jira-agent

Orkiestrator, który dla ticketu z Jira Cloud:

1. pobiera ticket (opis ADF → Markdown),
2. sprawdza, czy dla ticketu nie istnieje już otwarty PR (idempotencja),
3. robi shallow clone repo z dokumentacją i repo aplikacji, tworzy gałąź `agent/<KEY>-<slug>`,
4. uruchamia Claude Code w trybie nieinteraktywnym (`claude -p`) z ograniczoną listą narzędzi,
5. commituje zmiany i uruchamia `VALIDATE_COMMANDS` w repo aplikacji,
6. pushuje gałąź i tworzy **draft** PR,
7. dodaje komentarz w Jirze z linkiem do PR (albo z opisem błędu i etapem, na którym wystąpił).

Agent nigdy nie pushuje do gałęzi domyślnej — wyłącznie do `agent/*`.

## Wymagania

- Node 22+, pnpm 10 (`corepack enable`)
- git
- Claude Code CLI: `npm i -g @anthropic-ai/claude-code`

## Konfiguracja

Skopiuj `.env.example` do `.env` i uzupełnij:

| Zmienna                                       | Opis                                                                                                                                         |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `JIRA_BASE_URL`                               | np. `https://your-domain.atlassian.net`                                                                                                      |
| `JIRA_EMAIL`, `JIRA_API_TOKEN`                | konto techniczne agenta + [API token](https://id.atlassian.com/manage-profile/security/api-tokens)                                           |
| `GITHUB_TOKEN`                                | PAT (fine-grained) z dostępem do obu repo: _Contents_ read/write, _Pull requests_ read/write                                                 |
| `DOCS_REPO`, `APP_REPO`                       | `owner/repo`                                                                                                                                 |
| `ANTHROPIC_API_KEY`                           | klucz API dla Claude Code                                                                                                                    |
| `CLAUDE_MAX_TURNS`                            | limit tur agenta (domyślnie 30)                                                                                                              |
| `VALIDATE_COMMANDS`                           | komendy shella uruchamiane w repo aplikacji przed PR, np. `pnpm install --frozen-lockfile && pnpm lint && pnpm test`; puste = brak walidacji |
| `JIRA_STATUS_IN_PROGRESS`, `JIRA_STATUS_DONE` | (opcjonalne) nazwy statusów, do których agent przenosi ticket na starcie i po utworzeniu PR                                                  |
| `LOG_LEVEL`                                   | (opcjonalne) poziom logów pino                                                                                                               |

### Specyfikacja w tickecie

Jeśli opis ticketu zawiera linię `Spec: docs/ścieżka/do/pliku.md`, prompt wskaże agentowi ten plik.
Prefiks `docs/` oznacza katalog główny repo `DOCS_REPO`.

## Uruchomienie lokalne

```bash
pnpm install
pnpm agent PROJ-123
```

Inne komendy: `pnpm build`, `pnpm lint`, `pnpm test`, `pnpm typecheck`, `pnpm format`.

Docker:

```bash
docker build -t jira-agent .
docker run --rm --env-file .env jira-agent PROJ-123
```

## Uruchomienie w GitHub Actions

Workflow `.github/workflows/agent.yml` startuje na zdarzenie `repository_dispatch` typu
`jira-ticket-assigned`; klucz ticketu bierze z `client_payload.issue`, buduje obraz i uruchamia kontener.

W repo z tym agentem ustaw:

- **Secrets:** `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN`, `AGENT_GITHUB_TOKEN` (PAT — domyślny
  `GITHUB_TOKEN` z Actions nie ma dostępu do innych repo), `ANTHROPIC_API_KEY`
- **Variables:** `DOCS_REPO`, `APP_REPO`, `CLAUDE_MAX_TURNS`, `VALIDATE_COMMANDS`, opcjonalnie
  `JIRA_STATUS_IN_PROGRESS`, `JIRA_STATUS_DONE`

Ręczny test:

```bash
curl -X POST https://api.github.com/repos/OWNER/jira-agent/dispatches \
  -H "Authorization: Bearer <PAT>" \
  -H "Accept: application/vnd.github+json" \
  -d '{"event_type":"jira-ticket-assigned","client_payload":{"issue":"PROJ-123"}}'
```

## Reguła Jira Automation

_Project settings → Automation → Create rule_:

1. **Trigger:** _Issue assigned_
2. **Condition:** _Issue fields condition_ — `Assignee` equals konto agenta
3. **Action:** _Send web request_
   - URL: `https://api.github.com/repos/OWNER/jira-agent/dispatches`
   - Method: `POST`
   - Headers:
     - `Authorization`: `Bearer <PAT z uprawnieniem Contents: write do repo jira-agent>` (oznacz jako _hidden_)
     - `Accept`: `application/vnd.github+json`
   - Body (_Custom data_):
     ```json
     { "event_type": "jira-ticket-assigned", "client_payload": { "issue": "{{issue.key}}" } }
     ```

## Zachowanie przy błędach

Każdy błąd kończy się komentarzem w Jirze z nazwą etapu (np. _walidacja_) i komunikatem
(tokeny są maskowane). Katalog tymczasowy jest zawsze usuwany. Kod wyjścia CLI: `0` — PR utworzony
lub już istniał, `1` — błąd, `2` — nieprawidłowe argumenty.
