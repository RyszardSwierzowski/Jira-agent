# Jira Agent – stan projektu

> Dokument opisuje, **co jest zrobione i jak działa**, a nie co planujemy. Aktualizowany po każdym postępie.
> Ostatnia aktualizacja: 2026-12-29

## 1. Czym jest aplikacja

Aplikacja Node.js + TypeScript, która obsługuje zadania Jira Cloud przypisane do konta bota: zmienia ich status i dodaje komentarz napisany przez Claude (Claude CLI).
Uruchamiana lokalnie, ręcznie z wiersza poleceń.

## 2. Co działa

| Funkcja                    | Opis                                                                                                                                                                                                                               | Kod                                         | Sprawdzone                                    |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | --------------------------------------------- |
| Konfiguracja               | Wczytanie `.env` i walidacja (zod); błąd wymienia wszystkie niepoprawne zmienne; `TRIGGER_STATUS` musi różnić się od `TARGET_STATUS`; `ISSUE_TYPES` wybiera rodzaje zadań: `TASK` (zadania główne), `SUBTASK` albo oba (domyślnie) | `src/config/env.ts`                         | testy, na żywo                                |
| Kontrola połączenia        | `npm start` loguje się do Jiry i sprawdza, czy token należy do konta `BOT_ACCOUNT_ID`                                                                                                                                              | `src/index.ts`                              | na żywo                                       |
| Odczyt z Jiry              | Konto bota, zadanie po kluczu, wyszukiwanie JQL ze stronicowaniem, dostępne przejścia                                                                                                                                              | `src/jira/client.ts`                        | testy; na żywo `getMyself` i `search`         |
| Lista zadań bota           | Zadania przypisane do bota w statusie wyzwalającym, rodzaju z `ISSUE_TYPES`, od najstarszego (najwyżej 100); przy starcie aplikacji i komendą `assigned` wypisuje klucz, tytuł, status i przypisane konto, niczego nie zmienia     | `src/agent/find-bot-issues.ts`              | testy, na żywo                                |
| Zapis do Jiry              | Komentarz (tekst zamieniany na ADF), zmiana statusu po nazwie                                                                                                                                                                      | `src/jira/client.ts`, `src/jira/adf.ts`     | testy; **na żywo jeszcze nie**                |
| Błędy API                  | Rozróżnianie 401, 403, 404 i 429 (z czasem z `Retry-After`)                                                                                                                                                                        | `src/jira/errors.ts`                        | testy                                         |
| Obsługa zadania przez bota | Jeśli zadanie jest przypisane do bota, ma rodzaj z `ISSUE_TYPES` i status wyzwalający: Claude pisze komentarz, potem zmiana statusu na `TARGET_STATUS` i dodanie komentarza; w innym razie pominięcie z powodem                    | `src/agent/handle-issue.ts`                 | testy; **na żywo jeszcze nie**                |
| Obsługa całej listy        | Komenda `handle-all` obsługuje po kolei wszystkie zadania z listy bota; błąd jednego nie przerywa pozostałych                                                                                                                      | `src/agent/handle-bot-issues.ts`            | testy; **na żywo jeszcze nie**                |
| Komentarz od Claude        | `claude -p` bez narzędzi, z limitem 120 s; aplikacja dopisuje model (z odpowiedzi CLI) i effort (z `CLAUDE_EFFORT`)                                                                                                                | `src/claude/`, `src/agent/write-comment.ts` | testy; na żywo sama treść, bez zapisu w Jirze |

### Komendy CLI

`npm run cli -- <komenda>`:

| Komenda                     | Działanie                                    |
| --------------------------- | -------------------------------------------- |
| `me`                        | dane konta bota                              |
| `issue <KLUCZ>`             | podgląd zadania                              |
| `search "<JQL>"`            | wyszukiwanie zadań                           |
| `assigned`                  | zadania bota czekające na obsługę            |
| `comment <KLUCZ> "<tekst>"` | dodanie komentarza                           |
| `transitions <KLUCZ>`       | dostępne przejścia                           |
| `move <KLUCZ> "<status>"`   | przeniesienie do statusu                     |
| `handle <KLUCZ>`            | obsługa zadania jak bot (status + komentarz) |
| `handle-all`                | obsługa wszystkich zadań z `assigned`        |

## 3. Obecne ograniczenia

- Aplikacja **nie wykrywa przypisania sama**: obsługę trzeba uruchomić ręcznie komendą `handle` albo `handle-all`.
- PoC: Claude pisze tylko komentarz (zna klucz i tytuł zadania), nie wykonuje treści zadania.
- `handle` i `handle-all` wymagają zainstalowanego i zalogowanego Claude CLI.
- Gdy po zmianie statusu zawiedzie sam komentarz, bot go nie ponowi.
- Przy błędzie 429 aplikacja podaje czas oczekiwania, ale nie ponawia zapytania.
- Nazwy statusów są wpisane w enumie `JiraStatus` po polsku; zmiana języka konta bota lub workflow wymaga jego aktualizacji.

## 4. Jak to jest zbudowane

```
src/cli.ts, src/index.ts   wejście (komendy, kontrola połączenia)
src/agent/                 logika bota: handleIssue(key)
src/claude/                uruchamianie Claude CLI
src/jira/                  klient Jira REST API v3
src/config/                konfiguracja z .env
tests/                     testy vitest (układ jak w src/)
```

- Wejście jest oddzielone od logiki: `handleIssue` nie wie, skąd przyszedł klucz zadania.
- Claude pisze komentarz przed zmianami w Jirze, więc jego błąd nie zostawia zadania w połowie obsługi.
- Pytanie do Claude idzie przez standardowe wejście, a nie w poleceniu powłoki; Claude nie ma narzędzi ani tokenu Jiry.
- Najpierw zmiana statusu, potem komentarz: nowy status blokuje ponowną obsługę, więc nieudane próby nie mnożą komentarzy.
- Sekrety tylko w `.env` (w `.gitignore`).

### Biblioteki (zasada dla agentów)

- Do Jiry i GitHuba agenci używają **bibliotek oficjalnych**, jeśli istnieją.
- **GitHub:** `octokit` / `@octokit/rest` (API), `@actions/core` i `@actions/github` (kod w Actions).
- **Jira Cloud:** nie znamy oficjalnego klienta REST dla Node.js, więc jest własny klient (`src/jira/client.ts`) na oficjalnym REST API v3. Biblioteka społecznościowa (np. `jira.js`) tylko po wyraźnej zgodzie.
- Każda nowa zależność przechodzi przez skill `add-library` (podsumowanie i zgoda przed instalacją).

## 5. Czego dowiedzieliśmy się o Jirze

- Bot to zwykłe konto Atlassian założone na drugi e-mail.
- Token z zakresami nie działa przez `*.atlassian.net`, dlatego używamy zwykłego tokenu.
- Stary endpoint `/search` wycofano; działa `/search/jql`.
- Status zmienia się przez wykonanie przejścia (_transition_) po `id`, a nie przez wpisanie nazwy.
- API zwraca nazwy statusów w języku konta bota (`Do zrobienia`), ale JQL ich nie rozumie: po cichu zwraca pustą listę. Trzeba użyć `To Do` albo id statusu (z `GET /status`).
- W JQL subtaski wybiera `issuetype in subTaskIssueTypes()`, a zadania główne `not in`; w odpowiedzi API mówi o tym pole `issuetype.subtask`.

## 6. Dziennik postępów

Numery etapów w starszych wpisach odnoszą się do pierwotnego planu (`git show 133eb48:PLAN.md`).

| Data       | Etap             | Co zrobiono                                                                                                                                                                                    | Wnioski / decyzje                                                                                                                                                                                                                                                                              |
| ---------- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-20 | Planowanie       | Wywiad, weryfikacja wykonalności, powstał ten plan                                                                                                                                             | Całość wykonalna; kluczowe: konto bota, tunel dla webhooka, `repository_dispatch` dla Actions                                                                                                                                                                                                  |
| 2026-12-20 | Etap 0           | Ustalono zakres: Ty robisz manualnie                                                                                                                                                           | PLAN.md zostaje w katalogu głównym (nie w `.claude/`)                                                                                                                                                                                                                                          |
| 2026-12-20 | Etap 0           | **Etap 0 ukończony.** Projekt testowy, konto bota i token działają; `/myself` zwraca konto bota (`active: true`, `accountType: atlassian`). Zwykły alias/drugi e-mail wystarczył na konto bota | Token z zakresami nie działa przez `*.atlassian.net` (błąd „Client must be authenticated”) – używamy zwykłego tokenu; zakresy Classic (`read:jira-work`, `write:jira-work`, `read:jira-user`) + brama `api.atlassian.com/ex/jira/{cloudId}` dopiero w etapie 8. Adres bazowy trzymamy w `.env` |
| 2026-12-20 | Etap 0           | Zmiana zakresu: Ty klikasz, ja instruuję krok po kroku                                                                                                                                         | Punkty o wielu zadaniach naraz (częściowa awaria, izolacja błędów, równoległość) dopiszemy przed etapem 3                                                                                                                                                                                      |
| 2026-12-23 | Etap 2           | Układ kodu: testy w `tests/`, modele w `src/<obszar>/models/*.model.ts` (skille `test-layout`, `model-layout`)                                                                                 | Jira i GitHub: biblioteki oficjalne, jeśli istnieją; nowe zależności przez skill `add-library`                                                                                                                                                                                                 |
| 2026-12-23 | Etap 3           | Dodano `handleIssue`, komendę CLI `handle` i walidację, że `TRIGGER_STATUS` różni się od `TARGET_STATUS`                                                                                       | Status zmieniamy przed komentarzem, żeby nieudane próby nie mnożyły komentarzy. Plan jest elastyczny: kolejne funkcje wybieramy na bieżąco                                                                                                                                                     |
| 2026-12-23 | Etap 3           | Enum `JiraStatus` (`src/jira/models/status.model.ts`): klucze angielskie, wartości z odpowiedzi API; konfiguracja przyjmuje tylko te wartości                                                  | API zwraca nazwy w języku konta bota (`Do zrobienia`), ale JQL ich nie rozumie (działa `To Do` albo id statusu), co trzeba uwzględnić w etapie 4. Zmiana języka konta lub workflow wymaga aktualizacji enuma                                                                                   |
| 2026-12-23 | Etap 3           | PoC: komentarz bota informuje o pobraniu zadania i zawiera losowe zdanie do 5 wyrazów (`src/agent/random-sentence.ts`)                                                                         | Zdanie powstaje lokalnie z list słów; w etapie 7 zastąpi je odpowiedź Claude CLI                                                                                                                                                                                                               |
| 2026-12-29 | Dokumentacja     | PLAN.md opisuje stan projektu zamiast planu etapów                                                                                                                                             | Zapisujemy to, co zrobione; typecheck i lint czyste, 29 testów zielonych                                                                                                                                                                                                                       |
| 2026-12-29 | Lista zadań bota | Dodano `findBotIssues`, `getStatuses` w kliencie Jira i komendę CLI `assigned`                                                                                                                 | Podział: Claude kod i testy, użytkownik przegląd. Tylko zadania w `TRIGGER_STATUS`, na razie samo wypisanie. Filtr po id statusu, bo JQL nie rozumie polskich nazw                                                                                                                             |
| 2026-12-29 | Lista zadań bota | Start aplikacji (`npm start`, `npm run dev`) też wypisuje listę zadań bota                                                                                                                     | Odczyt jednorazowy przy starcie; aplikacja nie sprawdza Jiry cyklicznie                                                                                                                                                                                                                        |
| 2026-12-29 | Rodzaje zadań    | Zmienna `ISSUE_TYPES` i enum `IssueType` (`TASK`, `SUBTASK`); obejmuje listę zadań i `handleIssue`                                                                                             | Podział: Claude kod i testy, użytkownik przegląd. `TASK` to każdy typ, który nie jest subtaskiem (także Epik i Feature). Brak zmiennej = oba rodzaje                                                                                                                                           |
| 2026-12-29 | Komentarz Claude | Claude CLI pisze komentarz zamiast losowego zdania (usunięto `random-sentence.ts`); komenda `handle-all`; zmienne `CLAUDE_MODEL` i `CLAUDE_EFFORT`                                             | Podział: Claude kod i testy, użytkownik przegląd i test na żywo. „Code review” to status `W trakcie weryfikacji`. CLI nie zwraca effortu, więc ustawia go i podpisuje aplikacja. Docelowo agent ma dostawać faktyczne zadanie                                                                  |
