# Jira Agent

Bot, który obsługuje zadania Jira przypisane do jego konta: przenosi je do „W toku”, dodaje komentarz napisany przez Claude i przekazuje do weryfikacji. Stan projektu: [AGENTS.md](AGENTS.md), rzeczy do zrobienia: [src/TODO.md](src/TODO.md).

## Uruchomienie lokalne

Wymagane: Node.js 22+ i zalogowane Claude CLI.

1. `npm ci`
2. Skopiuj `.env.example` do `.env` i uzupełnij.
3. Uruchom jedną z dwóch ścieżek (obie zmieniają dane w Jirze):
   - `npm start` obsługuje raz całą listę zadań bota (`npm run cli -- assigned` tylko ją wypisuje),
   - `npm start -- KAN-X` obsługuje tylko wskazane zadanie, niezależnie od jego statusu i osoby przypisanej: dodaje komentarz o rozpoczęciu, po 10 s przekreśla go i dopisuje żart od Claude, a na końcu dodaje komentarz o zakończeniu. Statusu nie zmienia; filtr `ISSUE_TYPES` obowiązuje.

## Uruchomienie w GitHub Actions

Workflow [bot.yml](.github/workflows/bot.yml) obsługuje raz całą listę zadań bota albo jedno zadanie, jeśli dostanie jego numer (parametr `issue_key`). Repozytorium jest publiczne, więc logi uruchomień (tytuły zadań, odpowiedzi Claude) może czytać każdy.

### 1. Sekrety

W repozytorium: Settings → Secrets and variables → Actions → New repository secret.

| Sekret                                                            | Skąd                                             |
| ----------------------------------------------------------------- | ------------------------------------------------ |
| `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN`, `BOT_ACCOUNT_ID` | te same wartości co w `.env`, ale bez apostrofów |
| `CLAUDE_CODE_OAUTH_TOKEN`                                         | wynik polecenia `claude setup-token` (ważny rok) |

Pozostałe ustawienia (statusy, rodzaje zadań, model, effort) są w `bot.yml`; `.env` na nie nie wpływa.

### 2. Uruchomienie ręczne

Workflow musi być na gałęzi `main`. Actions → Jira bot → Run workflow. Pole z numerem zadania jest opcjonalne: puste oznacza całą listę.

### 3. Uruchomienie z Jiry

1. W GitHubie utwórz fine-grained personal access token: dostęp tylko do tego repozytorium, uprawnienie **Actions: Read and write**, krótka data ważności.
2. W Jirze: ustawienia projektu → Automation → dwie reguły (reguła ma jeden wyzwalacz):

   | Reguła            | Wyzwalacz                                  | Warunek                                        |
   | ----------------- | ------------------------------------------ | ---------------------------------------------- |
   | przypisanie       | Work item assigned                         | osoba przypisana to bot, status „Do zrobienia” |
   | cofnięcie statusu | Work item transitioned, do: „Do zrobienia” | osoba przypisana to bot                        |

3. W obu regułach akcja Send web request:
   - URL: `https://api.github.com/repos/RyszardSwierzowski/Jira-agent/actions/workflows/bot.yml/dispatches`
   - metoda: `POST`
   - nagłówki: `Authorization: Bearer <token>`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2026-03-10`, `User-Agent: jira-bot`
   - treść (Custom data): `{"ref":"main","inputs":{"issue_key":"{{issue.key}}"}}`

Z numerem zadania bot nie sprawdza statusu, więc każde uruchomienie dodaje nowe komentarze, także gdy jedno zadanie wyzwoli obie reguły. Treść `{"ref":"main"}` (bez numeru) uruchamia obsługę całej listy. Wynik żądania widać w Audit log reguły.

Token widzi każdy, kto może edytować regułę. Dlatego ma tylko uprawnienie Actions: może uruchamiać workflow, ale nie zmieni kodu. Plan Free w Jirze pozwala na 100 uruchomień reguł miesięcznie.

## Testy

Lokalnie: `npm test`. W każdym PR uruchamia je workflow [tests.yml](.github/workflows/tests.yml): po utworzeniu PR i po każdym nowym commicie. Nie potrzebuje sekretów. Wynik widać na dole strony PR.

Żeby nieudane testy blokowały scalenie: Settings → Rules → Rulesets → nowa reguła dla `main` → Require status checks to pass → `tests`.
