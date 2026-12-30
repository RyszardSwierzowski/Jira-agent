# Jira Agent

Bot, który obsługuje zadania Jira przypisane do jego konta: przenosi je do „W toku”, dodaje komentarz napisany przez Claude i przekazuje do weryfikacji. Stan projektu: [PLAN.md](PLAN.md), rzeczy do zrobienia: [src/TODO.md](src/TODO.md).

## Uruchomienie lokalne

Wymagane: Node.js 22+ i zalogowane Claude CLI.

1. `npm ci`
2. Skopiuj `.env.example` do `.env` i uzupełnij.
3. `npm start` obsługuje listę zadań (zmienia dane w Jirze), a `npm run cli -- assigned` tylko ją wypisuje.

## Uruchomienie w GitHub Actions

Workflow [bot.yml](.github/workflows/bot.yml) obsługuje raz całą listę zadań bota. Repozytorium jest publiczne, więc logi uruchomień (tytuły zadań, odpowiedzi Claude) może czytać każdy.

### 1. Sekrety

W repozytorium: Settings → Secrets and variables → Actions → New repository secret.

| Sekret                                                            | Skąd                                             |
| ----------------------------------------------------------------- | ------------------------------------------------ |
| `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN`, `BOT_ACCOUNT_ID` | te same wartości co w `.env`, ale bez apostrofów |
| `CLAUDE_CODE_OAUTH_TOKEN`                                         | wynik polecenia `claude setup-token` (ważny rok) |

Pozostałe ustawienia (statusy, rodzaje zadań, model, effort) są w `bot.yml`; `.env` na nie nie wpływa.

### 2. Uruchomienie ręczne

Workflow musi być na gałęzi `main`. Actions → Jira bot → Run workflow.

### 3. Uruchomienie z Jiry

1. W GitHubie utwórz fine-grained personal access token: dostęp tylko do tego repozytorium, uprawnienie **Actions: Read and write**, krótka data ważności.
2. W Jirze: ustawienia projektu → Automation → nowa reguła:
   - wyzwalacz: zadanie przypisane (Work item assigned),
   - warunek: osoba przypisana to bot, status „Do zrobienia”, typ Subtask,
   - akcja: Send web request.
3. Ustawienia akcji:
   - URL: `https://api.github.com/repos/RyszardSwierzowski/Jira-agent/actions/workflows/bot.yml/dispatches`
   - metoda: `POST`
   - nagłówki: `Authorization: Bearer <token>`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2026-03-10`
   - treść (Custom data): `{"ref":"main"}`

Token widzi każdy, kto może edytować regułę. Dlatego ma tylko uprawnienie Actions: może uruchamiać workflow, ale nie zmieni kodu. Plan Free w Jirze pozwala na 100 uruchomień reguł miesięcznie.
