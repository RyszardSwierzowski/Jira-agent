# Refactor – zmiany w plikach

> Co zmieniło się w każdym pliku od początku refactoru (2026-12-30, stan wyjściowy: commit `9b11b0e`).
> Stan projektu i decyzje są w [AGENTS.md](AGENTS.md).

## Jak zapisywać

- Po każdym kroku dopisz go w tabeli „Kroki”, a potem każdy zmieniony plik w tabeli jego grupy.
- Jedna zmiana to jeden wiersz. Kolejne zmiany tego samego pliku wpisuj bezpośrednio pod poprzednimi.
- Pisz, co się zmieniło: przeniesienie, nowa lub usunięta funkcja, inna sygnatura, inne działanie. Zmianę działania aplikacji zaznacz słowami **zmiana działania**.
- Po przeniesieniu pliku używaj nowej ścieżki, także w jego starszych wierszach. Usunięty plik zostaje w tabeli z opisem „Usunięty”.
- Nie wpisuj zmian w `AGENTS.md` i w tym pliku.

## Kroki

| Krok | Data       | Co zrobiono                                                                              | Zmiana działania |
| ---- | ---------- | ---------------------------------------------------------------------------------------- | ---------------- |
| 1    | 2026-12-30 | Modele przeniesione z `src/<obszar>/models/` do wspólnego `src/models/<obszar>/`         | nie              |
| 2    | 2026-12-30 | Mierzenie pokrycia testami (`npx vitest run --coverage`)                                 | nie              |
| 3    | 2026-12-30 | Uzupełnianie brakującego JSDoc                                                           | nie              |
| 4    | 2026-12-30 | `Number(...)` zastąpione funkcją `getNumberOrUndefined`                                  | nie              |
| 5    | 2026-12-30 | `PLAN.md` przemianowany na `AGENTS.md`                                                   | nie              |
| 6    | 2026-12-30 | Klient Jira: pusta odpowiedź zamiast danych jest błędem, bez rzutowania `undefined as T` | tak              |
| 7    | 2026-12-31 | Usunięty kod, którego nic nie używa                                                      | nie              |
| 8    | 2026-12-31 | Sprawdzanie konta bota wydzielone do `validateAccountId`                                 | nie              |
| 9    | 2026-12-31 | Pliki z `src/agent/`, ich modele i testy połączone w jeden serwis `agent-service`        | nie              |
| 10   | 2026-12-31 | `killTree` zamyka na Linuksie całe drzewo procesów                                       | tak              |
| 11   | 2027-01-01 | Logowanie z poziomami info, warn i error                                                 | tak              |
| 12   | 2027-01-01 | Wszystkie `console.log` zastąpione loggerem                                              | tak              |

## Zmiany per plik

### Kod: `src/`

| Plik                                 | Krok | Zmiana                                                                                                                                                                                                                                                    |
| ------------------------------------ | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/agent/agent-service.ts`         | 9    | Nowy plik: wszystkie funkcje bota. Parametry `writeComment` i `writeJoke` w funkcjach `handle…` nazywają się `commentWriter` i `jokeWriter`; `buildPrompt` to `buildCommentPrompt`, a stałe żartu mają w nazwie `JOKE`; `isIssueTypeEnabled` bez `export` |
| `src/agent/agent-service.ts`         | 11   | **Zmiana działania**: wpisy mają czas i poziom, pominięcia i za długi żart są ostrzeżeniami, a nieudane zadanie błędem. Parametr `log` zastąpiony przez `logger`, `describeResult` przez `logResult`, `describeAnswer` bez `key`                          |
| `src/agent/describe-answer.ts`       | 1    | Ścieżki importów modeli                                                                                                                                                                                                                                   |
| `src/agent/describe-answer.ts`       | 9    | Usunięty, treść w `agent-service.ts`                                                                                                                                                                                                                      |
| `src/agent/describe-result.ts`       | 1    | Ścieżki importów modeli                                                                                                                                                                                                                                   |
| `src/agent/describe-result.ts`       | 9    | Usunięty, treść w `agent-service.ts`                                                                                                                                                                                                                      |
| `src/agent/find-bot-issues.ts`       | 1    | Ścieżki importów modeli                                                                                                                                                                                                                                   |
| `src/agent/find-bot-issues.ts`       | 9    | Usunięty, treść w `agent-service.ts`                                                                                                                                                                                                                      |
| `src/agent/format-issue.ts`          | 1    | Ścieżki importów modeli                                                                                                                                                                                                                                   |
| `src/agent/format-issue.ts`          | 9    | Usunięty, treść w `agent-service.ts`                                                                                                                                                                                                                      |
| `src/agent/handle-bot-issues.ts`     | 1    | Ścieżki importów modeli                                                                                                                                                                                                                                   |
| `src/agent/handle-bot-issues.ts`     | 9    | Usunięty, treść w `agent-service.ts`                                                                                                                                                                                                                      |
| `src/agent/handle-issue.ts`          | 1    | Ścieżki importów modeli                                                                                                                                                                                                                                   |
| `src/agent/handle-issue.ts`          | 7    | `getSkipReason` bez `export` (używana tylko w tym pliku)                                                                                                                                                                                                  |
| `src/agent/handle-issue.ts`          | 9    | Usunięty, treść w `agent-service.ts`                                                                                                                                                                                                                      |
| `src/agent/handle-selected-issue.ts` | 1    | Ścieżki importów modeli                                                                                                                                                                                                                                   |
| `src/agent/handle-selected-issue.ts` | 9    | Usunięty, treść w `agent-service.ts`                                                                                                                                                                                                                      |
| `src/agent/parse-issue-key.ts`       | 9    | Usunięty, treść w `agent-service.ts`                                                                                                                                                                                                                      |
| `src/agent/validate-account-id.ts`   | 8    | Nowy plik z funkcją `validateAccountId` (kod przeniesiony z `src/index.ts`)                                                                                                                                                                               |
| `src/agent/validate-account-id.ts`   | 9    | Usunięty, treść w `agent-service.ts`                                                                                                                                                                                                                      |
| `src/agent/write-comment.ts`         | 1    | Ścieżki importów modeli                                                                                                                                                                                                                                   |
| `src/agent/write-comment.ts`         | 9    | Usunięty, treść w `agent-service.ts`                                                                                                                                                                                                                      |
| `src/agent/write-joke.ts`            | 1    | Ścieżki importów modeli                                                                                                                                                                                                                                   |
| `src/agent/write-joke.ts`            | 9    | Usunięty, treść w `agent-service.ts`                                                                                                                                                                                                                      |
| `src/claude/claude.ts`               | 1    | Ścieżki importów modeli                                                                                                                                                                                                                                   |
| `src/claude/command.ts`              | 1    | Ścieżki importów modeli                                                                                                                                                                                                                                   |
| `src/claude/command.ts`              | 10   | **Zmiana działania** poza Windowsem: polecenie ma własną grupę procesów, po limicie czasu jest zamykana cała (SIGTERM, po 2 s SIGKILL), a SIGINT, SIGTERM i SIGHUP są jej przekazywane. Nowe funkcje: `signalGroup`, `killGroup`, `killWindowsTree`       |
| `src/cli.ts`                         | 1    | Ścieżki importów modeli                                                                                                                                                                                                                                   |
| `src/cli.ts`                         | 3    | JSDoc stałej `USAGE`                                                                                                                                                                                                                                      |
| `src/cli.ts`                         | 9    | Importy z `agent-service`                                                                                                                                                                                                                                 |
| `src/cli.ts`                         | 11   | Błędy i wynik `handle` przez logger; wyniki pozostałych komend bez zmian                                                                                                                                                                                  |
| `src/cli.ts`                         | 12   | **Zmiana działania**: wyniki komend i pomoc mają czas i poziom; `me` wypisuje dane jako JSON                                                                                                                                                              |
| `src/config/env.ts`                  | 1    | Ścieżki importów modeli                                                                                                                                                                                                                                   |
| `src/index.ts`                       | 1    | Ścieżki importów modeli                                                                                                                                                                                                                                   |
| `src/index.ts`                       | 8    | Porównanie kont zastąpione wywołaniem `validateAccountId`                                                                                                                                                                                                 |
| `src/index.ts`                       | 9    | Importy z `agent-service`                                                                                                                                                                                                                                 |
| `src/index.ts`                       | 11   | `console` zastąpione loggerem                                                                                                                                                                                                                             |
| `src/jira/adf.ts`                    | 1    | Ścieżki importów modeli                                                                                                                                                                                                                                   |
| `src/jira/client.ts`                 | 1    | Ścieżki importów modeli                                                                                                                                                                                                                                   |
| `src/jira/client.ts`                 | 4    | Odczyt `Retry-After` przez `getNumberOrUndefined` zamiast `Number(...)`                                                                                                                                                                                   |
| `src/jira/client.ts`                 | 6    | Nowa funkcja `send` (żądanie i błędy HTTP); `request` tylko odczytuje JSON; `transitionIssue` woła samo `send`. **Zmiana działania**: pusta odpowiedź, gdy oczekujemy danych, rzuca błąd                                                                  |
| `src/jira/client.ts`                 | 7    | `searchIssues` bez parametru `options` (pola i limit 100 są stałymi); `getIssue` nie pobiera `description`                                                                                                                                                |
| `src/jira/errors.ts`                 | 1    | Ścieżki importów modeli                                                                                                                                                                                                                                   |
| `src/utils/utils.ts`                 | 4    | Nowy plik z funkcją `getNumberOrUndefined`                                                                                                                                                                                                                |
| `src/utils/utils.ts`                 | 11   | Nowa funkcja `createLogger` z pomocniczymi `writeLog` i `escapeAnnotation`                                                                                                                                                                                |

### Modele: `src/models/`

| Plik                                              | Krok | Zmiana                                                                                        |
| ------------------------------------------------- | ---- | --------------------------------------------------------------------------------------------- |
| `src/models/agent/agent-service.model.ts`         | 9    | Nowy plik: wszystkie modele bota, treść bez zmian                                             |
| `src/models/agent/agent-service.model.ts`         | 11   | `HandleSelectedIssueOptions.log` zmienione na `logger`                                        |
| `src/models/agent/find-bot-issues.model.ts`       | 1    | Przeniesiony z `src/agent/models/find-bot-issues.model.ts`; poprawione ścieżki importów       |
| `src/models/agent/find-bot-issues.model.ts`       | 9    | Usunięty, treść w `agent-service.model.ts`                                                    |
| `src/models/agent/handle-bot-issues.model.ts`     | 1    | Przeniesiony z `src/agent/models/handle-bot-issues.model.ts`, treść bez zmian                 |
| `src/models/agent/handle-bot-issues.model.ts`     | 9    | Usunięty, treść w `agent-service.model.ts`                                                    |
| `src/models/agent/handle-issue.model.ts`          | 1    | Przeniesiony z `src/agent/models/handle-issue.model.ts`; poprawione ścieżki importów          |
| `src/models/agent/handle-issue.model.ts`          | 9    | Usunięty, treść w `agent-service.model.ts`                                                    |
| `src/models/agent/handle-selected-issue.model.ts` | 1    | Przeniesiony z `src/agent/models/handle-selected-issue.model.ts`; poprawione ścieżki importów |
| `src/models/agent/handle-selected-issue.model.ts` | 9    | Usunięty, treść w `agent-service.model.ts`                                                    |
| `src/models/claude/claude.model.ts`               | 1    | Przeniesiony z `src/claude/models/claude.model.ts`; poprawione ścieżki importów               |
| `src/models/claude/command.model.ts`              | 1    | Przeniesiony z `src/claude/models/command.model.ts`, treść bez zmian                          |
| `src/models/config/env.model.ts`                  | 1    | Przeniesiony z `src/config/models/env.model.ts`; poprawione ścieżki importów                  |
| `src/models/jira/adf.model.ts`                    | 1    | Przeniesiony z `src/jira/models/adf.model.ts`, treść bez zmian                                |
| `src/models/jira/adf.model.ts`                    | 7    | `AdfText` bez `export` (używany tylko w tym pliku)                                            |
| `src/models/jira/client.model.ts`                 | 1    | Przeniesiony z `src/jira/models/client.model.ts`; poprawione ścieżki importów                 |
| `src/models/jira/client.model.ts`                 | 7    | Usunięte: `SearchOptions`, `JiraIssue.id`, `description`, `issuetype.name`                    |
| `src/models/jira/errors.model.ts`                 | 1    | Przeniesiony z `src/jira/models/errors.model.ts`, treść bez zmian                             |
| `src/models/jira/http.model.ts`                   | 1    | Przeniesiony z `src/jira/models/http.model.ts`, treść bez zmian                               |
| `src/models/jira/http.model.ts`                   | 7    | Usunięte nieużywane stałe `Ok`, `Created`, `NoContent`                                        |
| `src/models/jira/issue-type.model.ts`             | 1    | Przeniesiony z `src/jira/models/issue-type.model.ts`, treść bez zmian                         |
| `src/models/jira/status.model.ts`                 | 1    | Przeniesiony z `src/jira/models/status.model.ts`, treść bez zmian                             |
| `src/models/utils/utils.model.ts`                 | 11   | Nowy plik: `Logger` i `LogLevel`                                                              |

### Testy: `tests/`

| Plik                                        | Krok | Zmiana                                                                               |
| ------------------------------------------- | ---- | ------------------------------------------------------------------------------------ |
| `tests/agent/agent-service.test.ts`         | 9    | Nowy plik: te same 40 testów, dane pomocnicze wewnątrz `describe`                    |
| `tests/agent/agent-service.test.ts`         | 11   | Testy sprawdzają też poziom wpisów                                                   |
| `tests/agent/describe-answer.test.ts`       | 1    | Ścieżki importów modeli                                                              |
| `tests/agent/describe-answer.test.ts`       | 9    | Usunięty, treść w `agent-service.test.ts`                                            |
| `tests/agent/describe-result.test.ts`       | 1    | Ścieżki importów modeli                                                              |
| `tests/agent/describe-result.test.ts`       | 9    | Usunięty, treść w `agent-service.test.ts`                                            |
| `tests/agent/find-bot-issues.test.ts`       | 1    | Ścieżki importów modeli                                                              |
| `tests/agent/find-bot-issues.test.ts`       | 7    | Dane testowe bez `id`                                                                |
| `tests/agent/find-bot-issues.test.ts`       | 9    | Usunięty, treść w `agent-service.test.ts`                                            |
| `tests/agent/format-issue.test.ts`          | 1    | Ścieżki importów modeli                                                              |
| `tests/agent/format-issue.test.ts`          | 7    | Dane testowe bez `id`                                                                |
| `tests/agent/format-issue.test.ts`          | 9    | Usunięty, treść w `agent-service.test.ts`                                            |
| `tests/agent/handle-bot-issues.test.ts`     | 1    | Ścieżki importów modeli                                                              |
| `tests/agent/handle-bot-issues.test.ts`     | 7    | Dane testowe bez `id`                                                                |
| `tests/agent/handle-bot-issues.test.ts`     | 9    | Usunięty, treść w `agent-service.test.ts`                                            |
| `tests/agent/handle-issue.test.ts`          | 1    | Ścieżki importów modeli                                                              |
| `tests/agent/handle-issue.test.ts`          | 7    | Dane testowe bez `id` i `issuetype.name`                                             |
| `tests/agent/handle-issue.test.ts`          | 9    | Usunięty, treść w `agent-service.test.ts`                                            |
| `tests/agent/handle-selected-issue.test.ts` | 1    | Ścieżki importów modeli                                                              |
| `tests/agent/handle-selected-issue.test.ts` | 7    | Dane testowe bez `id` i `issuetype.name`                                             |
| `tests/agent/handle-selected-issue.test.ts` | 9    | Usunięty, treść w `agent-service.test.ts`                                            |
| `tests/agent/parse-issue-key.test.ts`       | 9    | Usunięty, treść w `agent-service.test.ts`                                            |
| `tests/agent/validate-account-id.test.ts`   | 8    | Nowy plik: testy `validateAccountId`                                                 |
| `tests/agent/validate-account-id.test.ts`   | 9    | Usunięty, treść w `agent-service.test.ts`                                            |
| `tests/agent/write-comment.test.ts`         | 1    | Ścieżki importów modeli                                                              |
| `tests/agent/write-comment.test.ts`         | 7    | Dane testowe bez `id`                                                                |
| `tests/agent/write-comment.test.ts`         | 9    | Usunięty, treść w `agent-service.test.ts`                                            |
| `tests/agent/write-joke.test.ts`            | 1    | Ścieżki importów modeli                                                              |
| `tests/agent/write-joke.test.ts`            | 9    | Usunięty, treść w `agent-service.test.ts`                                            |
| `tests/claude/claude.test.ts`               | 1    | Ścieżki importów modeli                                                              |
| `tests/claude/command.test.ts`              | 10   | Testy zamykania procesów potomnych (dwa tylko poza Windowsem)                        |
| `tests/claude/fixtures/process-tree.mjs`    | 10   | Nowy plik: polecenie z procesem potomnym do testów                                   |
| `tests/claude/fixtures/run-command.ts`      | 10   | Nowy plik: aplikacja uruchamiająca polecenie, zamykana w teście                      |
| `tests/config/env.test.ts`                  | 1    | Ścieżki importów modeli                                                              |
| `tests/jira/client.test.ts`                 | 1    | Ścieżki importów modeli                                                              |
| `tests/jira/client.test.ts`                 | 6    | Test pustej odpowiedzi                                                               |
| `tests/jira/client.test.ts`                 | 7    | Kody 200, 201 i 204 zamiast usuniętych stałych `HttpStatus`                          |
| `tests/models/jira/errors.model.test.ts`    | 1    | Przeniesiony z `tests/jira/models/errors.model.test.ts`; poprawione ścieżki importów |
| `tests/models/jira/http.model.test.ts`      | 1    | Przeniesiony z `tests/jira/models/http.model.test.ts`; poprawione ścieżki importów   |
| `tests/utils/utils.test.ts`                 | 4    | Nowy plik: testy `getNumberOrUndefined`                                              |
| `tests/utils/utils.test.ts`                 | 11   | Testy `createLogger`                                                                 |
| `tests/utils/fixtures/fake-logger.ts`       | 11   | Nowy plik: logger zapisujący wpisy do tablicy                                        |

### Konfiguracja i dokumentacja

| Plik                                   | Krok | Zmiana                                                                                          |
| -------------------------------------- | ---- | ----------------------------------------------------------------------------------------------- |
| `.claude/skills/add-library/SKILL.md`  | 5    | Odwołania do `PLAN.md` zmienione na `AGENTS.md`                                                 |
| `.claude/skills/ask-user/SKILL.md`     | 5    | Odwołania do `PLAN.md` zmienione na `AGENTS.md`                                                 |
| `.claude/skills/model-layout/SKILL.md` | 1    | Nowa reguła: modele we wspólnym `src/models/<obszar>/`, testy modeli w `tests/models/<obszar>/` |
| `CLAUDE.md`                            | 5    | Odwołania do `PLAN.md` zmienione na `AGENTS.md`                                                 |
| `README.md`                            | 5    | Odwołania do `PLAN.md` zmienione na `AGENTS.md`                                                 |
| `package-lock.json`                    | 2    | Zapis `@vitest/coverage-v8` i jego zależności (12 pakietów)                                     |
| `package.json`                         | 2    | Dodana zależność deweloperska `@vitest/coverage-v8` (`^5.1.2`)                                  |
| `src/TODO.md`                          | 5    | Odwołania do `PLAN.md` zmienione na `AGENTS.md`                                                 |
| `src/TODO.md`                          | 6    | Z tabeli nazw usunięte `text` w `src/jira/client.ts` (już przemianowane)                        |
| `src/TODO.md`                          | 9    | Ścieżki do plików bota zmienione na `agent-service.ts`                                          |
| `src/TODO.md`                          | 10   | Uaktualniona sekcja o zamykaniu Claude CLI                                                      |
| `src/TODO.md`                          | 11   | Sekcja o logowaniu oznaczona jako zrobiona                                                      |
