# Jira Agent – stan projektu

> Dokument opisuje, **co jest zrobione i jak działa**, a nie co planujemy. Aktualizowany po każdym postępie.
> Ostatnia aktualizacja: 2026-12-30

## 1. Czym jest aplikacja

Aplikacja Node.js + TypeScript, która obsługuje zadania Jira Cloud przypisane do konta bota: zmienia ich status i dodaje komentarz napisany przez Claude (Claude CLI).
Uruchamiana lokalnie z wiersza poleceń albo w GitHub Actions. Ma dwie niezależne ścieżki:

1. **bez numeru zadania** (`npm start`): raz obsługuje całą listę czekających zadań bota,
2. **z numerem zadania** (`npm start -- KAN-4`): obsługuje tylko to zadanie, niezależnie od statusu i osoby przypisanej.

To PoC: Claude pisze tylko komentarz albo żart, nie wykonuje jeszcze treści zadania.

## 2. Co działa

| Funkcja                    | Opis                                                                                                                                                                                                                                                                          | Kod                                                                                             | Sprawdzone                                                                                  |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Konfiguracja               | Wczytanie `.env` i walidacja (zod); błąd wymienia wszystkie niepoprawne zmienne (lista zmiennych niżej)                                                                                                                                                                       | `src/config/env.ts`                                                                             | testy, na żywo                                                                              |
| Kontrola połączenia        | Przy starcie, przed obsługą zadań: logowanie do Jiry i sprawdzenie, czy token należy do konta `BOT_ACCOUNT_ID`                                                                                                                                                                | `src/index.ts`                                                                                  | na żywo                                                                                     |
| Odczyt z Jiry              | Konto bota, zadanie po kluczu, wyszukiwanie JQL ze stronicowaniem, dostępne przejścia, lista statusów                                                                                                                                                                         | `src/jira/client.ts`                                                                            | testy, na żywo                                                                              |
| Lista zadań bota           | Zadania przypisane do bota w statusie wyzwalającym, rodzaju z `ISSUE_TYPES`, od najstarszego (najwyżej 100); komenda `assigned` wypisuje klucz, tytuł, status i przypisane konto, niczego nie zmienia                                                                         | `src/agent/find-bot-issues.ts`                                                                  | testy, na żywo                                                                              |
| Zapis do Jiry              | Komentarz (tekst zamieniany na ADF), zmiana statusu po nazwie                                                                                                                                                                                                                 | `src/jira/client.ts`, `src/jira/adf.ts`                                                         | testy, na żywo                                                                              |
| Błędy API                  | Rozróżnianie 401, 403, 404 i 429 (z czasem z `Retry-After`)                                                                                                                                                                                                                   | `src/jira/errors.ts`                                                                            | testy                                                                                       |
| Obsługa zadania przez bota | Jeśli zadanie jest przypisane do bota, ma rodzaj z `ISSUE_TYPES` i status wyzwalający: zmiana statusu na „W toku” i jej potwierdzenie, dopiero wtedy Claude pisze komentarz, potem dodanie komentarza i zmiana statusu na `TARGET_STATUS`; w innym razie pominięcie z powodem | `src/agent/handle-issue.ts`                                                                     | testy, na żywo                                                                              |
| Obsługa całej listy        | Start aplikacji (`npm start`, `npm run dev`) i komenda `handle-all` wypisują listę zadań bota i obsługują je raz, po kolei, z logiem na bieżąco; błąd jednego nie przerywa pozostałych, a aplikacja kończy się wtedy kodem 1                                                  | `src/agent/handle-bot-issues.ts`                                                                | testy, na żywo                                                                              |
| Komentarz od Claude        | `claude -p` bez narzędzi, z limitem 120 s; aplikacja dopisuje model (z odpowiedzi CLI) i effort (z `CLAUDE_EFFORT`), a w konsoli wypisuje odpowiedź, model, effort, czas i szacowany koszt                                                                                    | `src/claude/`, `src/agent/write-comment.ts`                                                     | testy, na żywo                                                                              |
| Obsługa wskazanego zadania | Numer w argumencie `npm start`; komentarz o rozpoczęciu, po 10 s przekreślony i uzupełniony żartem od Claude (do 20 wyrazów, najwyżej 3 próby), na końcu nowy komentarz o zakończeniu; obowiązuje filtr `ISSUE_TYPES`, błędny numer kończy aplikację przed połączeniem z Jirą | `src/agent/handle-selected-issue.ts`, `src/agent/write-joke.ts`, `src/agent/parse-issue-key.ts` | testy, prawdziwy Claude z atrapą Jiry; **na prawdziwej Jirze jeszcze nie**                  |
| GitHub Actions             | Workflow uruchamia bota raz: ręcznie albo z Jira Automation (`workflow_dispatch`), z opcjonalnym numerem zadania (`issue_key`); jedno uruchomienie naraz, do 100 czeka w kolejce, limit 15 min, logowanie Claude sprawdzane przed zmianami w Jirze                            | `.github/workflows/bot.yml`, instrukcja w [README.md](README.md)                                | na GitHubie start, logowanie i odczyt listy; **obsługa zadania i start z Jiry jeszcze nie** |
| Testy w PR                 | Workflow uruchamia `npm test` po utworzeniu PR, po każdym nowym commicie w nim i po ponownym otwarciu; bez sekretów, limit 10 min, nowy commit przerywa poprzednie testy                                                                                                      | `.github/workflows/tests.yml`                                                                   | `npm ci` i testy na czystej kopii bez `.env` (Windows); **na GitHubie jeszcze nie**         |

### Przebieg bez numeru zadania (lista)

1. Odczyt z Jiry: czy zadanie jest przypisane do bota, ma właściwy rodzaj i status `TRIGGER_STATUS`; jeśli nie, pominięcie.
2. Zmiana statusu na „W toku” i ponowny odczyt, który ją potwierdza; bez tego Claude nie startuje.
3. Osobne uruchomienie `claude -p` dla tego zadania: Claude pisze komentarz.
4. Dodanie komentarza z podpisem (model i effort).
5. Zmiana statusu na `TARGET_STATUS`.

### Przebieg z numerem zadania

1. Odczyt z Jiry i sprawdzenie samego rodzaju zadania (`ISSUE_TYPES`).
2. Komentarz „Agent rozpoczyna pracę nad zadaniem.”; aplikacja zapamiętuje jego id.
3. Odczekanie 10 s, potem Claude pisze żart.
4. Edycja komentarza o zapamiętanym id: dotychczasowy tekst przekreślony, żart od nowej linii.
5. Nowy komentarz „Agent zakończył pracę nad zadaniem.”

### Konfiguracja (`.env`)

| Zmienna                                         | Znaczenie                                                                           |
| ----------------------------------------------- | ----------------------------------------------------------------------------------- |
| `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN` | adres Jiry i dane logowania bota                                                    |
| `BOT_ACCOUNT_ID`                                | konto, którego zadania obsługuje bot                                                |
| `TRIGGER_STATUS`                                | status, z którego bot bierze zadania                                                |
| `TARGET_STATUS`                                 | status po obsłudze; inny niż `TRIGGER_STATUS`, a żaden z nich nie może być „W toku” |
| `ISSUE_TYPES`                                   | `TASK` (zadania główne), `SUBTASK` albo oba po przecinku; domyślnie oba             |
| `CLAUDE_MODEL`                                  | wymagany: `claude-haiku-5-5`, `claude-sonnet-5-6` albo `claude-opus-5-6`            |
| `CLAUDE_EFFORT`                                 | `low`, `medium`, `high`, `xhigh` albo `max`; domyślnie `low`                        |

### Komendy CLI

`npm run cli -- <komenda>`; dane w Jirze zmieniają `comment`, `move`, `handle` i `handle-all`:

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

- Obsługa wskazanego zadania **nie zmienia statusu** i nie pamięta wcześniejszych uruchomień: każde dodaje nowe komentarze, także gdy jedno zadanie wyzwoli obie reguły w Jirze.
- Gdy zawiedzie Claude lub Jira, wskazane zadanie zostaje z komentarzem o rozpoczęciu, bez komentarza o zakończeniu.
- W GitHub Actions ustawienia inne niż sekrety są wpisane w `bot.yml`, osobno od `.env`; repozytorium jest publiczne, więc logi też.
- Nieudane testy są widoczne w PR, ale **nie blokują scalenia**: to wymaga reguły w ustawieniach repozytorium. Typecheck, lint i formatowanie nie są w PR sprawdzane.
- Aplikacja **nie wykrywa przypisania sama** (ma ją uruchamiać reguła Jira Automation; reguła wysyła już żądanie, ale GitHub odrzucił je kodem 401, bo nie rozpoznał tokena): obsługuje listę raz, przy starcie albo komendą `handle` / `handle-all`.
- `npm run dev` obsługuje listę ponownie po każdym zapisie pliku z kodem, więc od razu bierze nowe zadania z Jiry.
- Claude zna tylko klucz i tytuł zadania, bez opisu i komentarzy.
- Obsługa zadań wymaga zainstalowanego i zalogowanego Claude CLI.
- Gdy w trakcie pracy zawiedzie Claude lub Jira, zadanie zostaje w „W toku” i bot go nie ponowi; trzeba je ręcznie cofnąć do `TRIGGER_STATUS`.
- Zadanie cofnięte do `TRIGGER_STATUS` jest obsługiwane od nowa i dostaje kolejny komentarz.
- Limit czasu (120 s) ma tylko Claude i jest wpisany w kod. Zapytania do Jiry nie mają własnego limitu, a całe zadanie i koszt Claude nie mają żadnego.
- Zamknięcie aplikacji **nie zamyka Claude**: proces działa dalej w tle, a zadanie zostaje w „W toku” (szczegóły w [src/TODO.md](src/TODO.md)).
- Na Linuksie (GitHub Actions) sprawdzone są start, logowanie i odczyt listy, ale nie obsługa zadania. Po przekroczeniu limitu czasu Claude może tam zostać w tle.
- Dwie kopie aplikacji uruchomione w tej samej chwili mogą obsłużyć to samo zadanie: Jira nie daje zmiany statusu z warunkiem.
- Przy błędzie 429 aplikacja podaje czas oczekiwania, ale nie ponawia zapytania.
- Nazwy statusów są wpisane w enumie `JiraStatus` po polsku; zmiana języka konta bota lub workflow wymaga jego aktualizacji.

## 4. Jak to jest zbudowane

```
src/cli.ts, src/index.ts   wejście (komendy; start aplikacji i obsługa listy)
src/agent/                 logika bota: lista zadań, obsługa zadania, treść komentarza
src/claude/                uruchamianie Claude CLI
src/jira/                  klient Jira REST API v3
src/config/                konfiguracja z .env
src/models/                typy, klasy i enumy, w podkatalogach jak w src/
src/TODO.md                rzeczy do zrobienia
src/REPOS_PLAN.md          plan pobierania repozytoriów (niezrobione)
.github/workflows/bot.yml  uruchamianie bota w GitHub Actions
.github/workflows/tests.yml testy przy PR
tests/                     testy vitest (układ jak w src/)
```

- Wejście jest oddzielone od logiki: `handleIssue` nie wie, skąd przyszedł klucz zadania.
- Claude startuje dopiero, gdy ponowny odczyt z Jiry potwierdzi status „W toku”.
- Pytanie do Claude idzie przez standardowe wejście, a nie w poleceniu powłoki; Claude nie ma narzędzi ani tokenu Jiry.
- Status „W toku” blokuje ponowną obsługę, więc nieudane próby nie mnożą komentarzy. Status docelowy jest ustawiany na końcu, więc do weryfikacji nie trafia zadanie bez komentarza.
- Sekrety tylko w `.env` (w `.gitignore`).

### Biblioteki (zasada dla agentów)

- Do Jiry i GitHuba agenci używają **bibliotek oficjalnych**, jeśli istnieją.
- **GitHub:** `octokit` / `@octokit/rest` (API), `@actions/core` i `@actions/github` (kod w Actions).
- **Jira Cloud:** nie znamy oficjalnego klienta REST dla Node.js, więc jest własny klient (`src/jira/client.ts`) na oficjalnym REST API v3. Biblioteka społecznościowa (np. `jira.js`) tylko po wyraźnej zgodzie.
- Każda nowa zależność przechodzi przez skill `add-library` (podsumowanie i zgoda przed instalacją).

## 5. Czego się dowiedzieliśmy

### Jira

- Bot to zwykłe konto Atlassian założone na drugi e-mail.
- Token z zakresami nie działa przez `*.atlassian.net`, dlatego używamy zwykłego tokenu.
- Stary endpoint `/search` wycofano; działa `/search/jql`.
- Status zmienia się przez wykonanie przejścia (_transition_) po `id`, a nie przez wpisanie nazwy.
- API zwraca nazwy statusów w języku konta bota (`Do zrobienia`), ale JQL ich nie rozumie: po cichu zwraca pustą listę. Trzeba użyć `To Do` albo id statusu (z `GET /status`).
- W JQL subtaski wybiera `issuetype in subTaskIssueTypes()`, a zadania główne `not in`; w odpowiedzi API mówi o tym pole `issuetype.subtask`.

### Claude CLI

- Na Windowsie `claude` to plik `.cmd`, więc Node musi uruchamiać go przez powłokę; przy przerwaniu trzeba zamknąć też procesy potomne.
- Wynik JSON zawiera model, czas i koszt, ale nie effort.
- Koszt jest liczony według cennika API; przy logowaniu subskrypcją to szacunek, a nie opłata.
- Dostęp do plików blokują reguły `permissions.deny`, np. `Read(./.env)`; bot może je dostać przez `--settings`, także z `--safe-mode` i `--restricted` (sprawdzone). Nie obejmują np. `grep -r` ani skryptów, które same otwierają pliki.

### GitHub API i Jira Automation

- 401 `Requires authentication` oznacza, że token nie dotarł (np. brak nagłówka `Authorization: Bearer …`), a `Bad credentials`, że jest błędny lub wygasł.
- Żądanie bez nagłówka `User-Agent` GitHub odrzuca.
- Reguła Jira Automation ma jeden wyzwalacz, więc przypisanie i zmiana statusu wymagają dwóch reguł. Wynik każdego uruchomienia jest w Audit log reguły.

## 6. Dziennik postępów

Numery etapów w starszych wpisach odnoszą się do pierwotnego planu (`git show 133eb48:PLAN.md`).

| Data       | Etap              | Co zrobiono                                                                                                                                                                                    | Wnioski / decyzje                                                                                                                                                                                                                                                                                                                                    |
| ---------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-20 | Planowanie        | Wywiad, weryfikacja wykonalności, powstał ten plan                                                                                                                                             | Całość wykonalna; kluczowe: konto bota, tunel dla webhooka, `repository_dispatch` dla Actions                                                                                                                                                                                                                                                        |
| 2026-12-20 | Etap 0            | Ustalono zakres: Ty robisz manualnie                                                                                                                                                           | PLAN.md zostaje w katalogu głównym (nie w `.claude/`)                                                                                                                                                                                                                                                                                                |
| 2026-12-20 | Etap 0            | **Etap 0 ukończony.** Projekt testowy, konto bota i token działają; `/myself` zwraca konto bota (`active: true`, `accountType: atlassian`). Zwykły alias/drugi e-mail wystarczył na konto bota | Token z zakresami nie działa przez `*.atlassian.net` (błąd „Client must be authenticated”) – używamy zwykłego tokenu; zakresy Classic (`read:jira-work`, `write:jira-work`, `read:jira-user`) + brama `api.atlassian.com/ex/jira/{cloudId}` dopiero w etapie 8. Adres bazowy trzymamy w `.env`                                                       |
| 2026-12-20 | Etap 0            | Zmiana zakresu: Ty klikasz, ja instruuję krok po kroku                                                                                                                                         | Punkty o wielu zadaniach naraz (częściowa awaria, izolacja błędów, równoległość) dopiszemy przed etapem 3                                                                                                                                                                                                                                            |
| 2026-12-23 | Etap 2            | Układ kodu: testy w `tests/`, modele w `src/<obszar>/models/*.model.ts` (skille `test-layout`, `model-layout`)                                                                                 | Jira i GitHub: biblioteki oficjalne, jeśli istnieją; nowe zależności przez skill `add-library`                                                                                                                                                                                                                                                       |
| 2026-12-23 | Etap 3            | Dodano `handleIssue`, komendę CLI `handle` i walidację, że `TRIGGER_STATUS` różni się od `TARGET_STATUS`                                                                                       | Status zmieniamy przed komentarzem, żeby nieudane próby nie mnożyły komentarzy. Plan jest elastyczny: kolejne funkcje wybieramy na bieżąco                                                                                                                                                                                                           |
| 2026-12-23 | Etap 3            | Enum `JiraStatus` (`src/jira/models/status.model.ts`): klucze angielskie, wartości z odpowiedzi API; konfiguracja przyjmuje tylko te wartości                                                  | API zwraca nazwy w języku konta bota (`Do zrobienia`), ale JQL ich nie rozumie (działa `To Do` albo id statusu), co trzeba uwzględnić w etapie 4. Zmiana języka konta lub workflow wymaga aktualizacji enuma                                                                                                                                         |
| 2026-12-23 | Etap 3            | PoC: komentarz bota informuje o pobraniu zadania i zawiera losowe zdanie do 5 wyrazów (`src/agent/random-sentence.ts`)                                                                         | Zdanie powstaje lokalnie z list słów; w etapie 7 zastąpi je odpowiedź Claude CLI                                                                                                                                                                                                                                                                     |
| 2026-12-29 | Dokumentacja      | PLAN.md opisuje stan projektu zamiast planu etapów                                                                                                                                             | Zapisujemy to, co zrobione; typecheck i lint czyste, 29 testów zielonych                                                                                                                                                                                                                                                                             |
| 2026-12-29 | Lista zadań bota  | Dodano `findBotIssues`, `getStatuses` w kliencie Jira i komendę CLI `assigned`                                                                                                                 | Podział: Claude kod i testy, użytkownik przegląd. Tylko zadania w `TRIGGER_STATUS`, na razie samo wypisanie. Filtr po id statusu, bo JQL nie rozumie polskich nazw                                                                                                                                                                                   |
| 2026-12-29 | Lista zadań bota  | Start aplikacji (`npm start`, `npm run dev`) też wypisuje listę zadań bota                                                                                                                     | Odczyt jednorazowy przy starcie; aplikacja nie sprawdza Jiry cyklicznie                                                                                                                                                                                                                                                                              |
| 2026-12-29 | Rodzaje zadań     | Zmienna `ISSUE_TYPES` i enum `IssueType` (`TASK`, `SUBTASK`); obejmuje listę zadań i `handleIssue`                                                                                             | Podział: Claude kod i testy, użytkownik przegląd. `TASK` to każdy typ, który nie jest subtaskiem (także Epik i Feature). Brak zmiennej = oba rodzaje                                                                                                                                                                                                 |
| 2026-12-29 | Komentarz Claude  | Claude CLI pisze komentarz zamiast losowego zdania (usunięto `random-sentence.ts`); komenda `handle-all`; zmienne `CLAUDE_MODEL` i `CLAUDE_EFFORT`                                             | Podział: Claude kod i testy, użytkownik przegląd i test na żywo. „Code review” to status `W trakcie weryfikacji`. CLI nie zwraca effortu, więc ustawia go i podpisuje aplikacja. Docelowo agent ma dostawać faktyczne zadanie                                                                                                                        |
| 2026-12-29 | Log odpowiedzi    | `handle` i `handle-all` wypisują w konsoli odpowiedź Claude ze statystykami                                                                                                                    | Podział: Claude kod i testy, użytkownik przegląd. Koszt z CLI jest według cennika API, przy subskrypcji to szacunek                                                                                                                                                                                                                                  |
| 2026-12-29 | Model Claude      | `CLAUDE_MODEL` jest wymagany; bez niego aplikacja się nie uruchamia                                                                                                                            | Decyzja użytkownika: żaden model nie może wybrać się domyślnie. `CLAUDE_EFFORT` nadal domyślnie `low`                                                                                                                                                                                                                                                |
| 2026-12-29 | Model Claude      | Enum `ClaudeModel` z pełnymi nazwami: `claude-haiku-5-5`, `claude-sonnet-5-6`, `claude-opus-5-6`                                                                                               | Aliasy (`opus`) nie są przyjmowane, żeby wersja modelu nie zmieniała się sama; nowy model wymaga dopisania do enuma                                                                                                                                                                                                                                  |
| 2026-12-29 | Model Claude      | `.env` i `.env.example` ustawiają Haiku 5.5 z effortem `low`                                                                                                                                   | Model nadal wskazany jawnie: kod nie ma wartości domyślnej dla `CLAUDE_MODEL`                                                                                                                                                                                                                                                                        |
| 2026-12-29 | Status „W toku”   | Przed startem Claude bot przenosi zadanie do „W toku” i potwierdza to odczytem; komentarz dodaje przed zmianą na status docelowy                                                               | Decyzja użytkownika: Claude startuje tylko po udanej zmianie statusu. Po błędzie zadanie zostaje w „W toku”                                                                                                                                                                                                                                          |
| 2026-12-29 | Start aplikacji   | `npm start` i `npm run dev` od razu obsługują listę zadań bota (raz), a postęp każdego zadania jest logowany na bieżąco                                                                        | Podział: Claude kod i testy, użytkownik przegląd i pierwsze uruchomienie na żywo. Bez cyklicznego sprawdzania Jiry                                                                                                                                                                                                                                   |
| 2026-12-29 | Test na żywo      | KAN-4 obsłużone przy starcie aplikacji: To Do → In Progress → komentarz → In Review                                                                                                            | Całość trwała ok. 4 s, więc status „W toku” łatwo przeoczyć na tablicy; widać go w historii zadania                                                                                                                                                                                                                                                  |
| 2026-12-29 | Test na żywo      | KAN-3 i KAN-4 cofnięte do „Do zrobienia” i obsłużone w jednym uruchomieniu, po kolei, z osobnymi komentarzami                                                                                  | Obsługa listy, kolejność od najstarszego i `ISSUE_TYPES=SUBTASK` potwierdzone na żywo; ok. 4 s na zadanie                                                                                                                                                                                                                                            |
| 2026-12-30 | Zamykanie CLI     | Sprawdzono, że po zamknięciu aplikacji Claude działa dalej; opis i zadania w `src/TODO.md`                                                                                                     | Poprawka jeszcze niezrobiona; najlepiej przed zlecaniem agentowi prawdziwych zadań. Do decyzji: co zrobić z przerwanym zadaniem                                                                                                                                                                                                                      |
| 2026-12-30 | GitHub Actions    | Workflow `bot.yml` i instrukcja w README; zależności: `actions/checkout` v7.0.1, `actions/setup-node` v7.2.0 (przypięte do commitów), Claude CLI 2.1.357                                       | Podział: Claude workflow, użytkownik sekrety i scalenie do `main`. Token subskrypcji zamiast klucza API; pełne logi publicznie (decyzja użytkownika). `workflow_dispatch` zamiast `repository_dispatch`, bo token w Jirze potrzebuje wtedy tylko Actions, a nie zapisu do kodu. Odrzucone: `git clone` i Node z obrazu serwera, `claude-code-action` |
| 2026-12-30 | Konfiguracja      | Wartości tekstowe w `.env`, `.env.example` i `bot.yml` są w apostrofach; reguła w CLAUDE.md                                                                                                    | Decyzja użytkownika. Apostrofy nie wchodzą do wartości, ale do GitHub Secrets wkleja się wartości bez nich                                                                                                                                                                                                                                           |
| 2026-12-30 | GitHub Actions    | Pierwsze uruchomienie `bot.yml` na GitHubie: logowanie Claude i Jiry działa, lista zadań była pusta                                                                                            | Aplikacja startuje na Linuksie. Do sprawdzenia: obsługa prawdziwego zadania i uruchamianie z Jiry                                                                                                                                                                                                                                                    |
| 2026-12-30 | GitHub Actions    | `bot.yml` obsługuje oba rodzaje zadań: `ISSUE_TYPES: 'SUBTASK,TASK'`                                                                                                                           | Zmiana użytkownika, scalona do `main`                                                                                                                                                                                                                                                                                                                |
| 2026-12-30 | Jira Automation   | Użytkownik utworzył regułę, która uruchamia `bot.yml`; wyzwalacz działa i żądanie dociera do GitHuba                                                                                           | GitHub odpowiedział 401 `Requires authentication`: do poprawy nagłówek `Authorization` w regule. Kod bez zmian                                                                                                                                                                                                                                       |
| 2026-12-30 | Wskazane zadanie  | Opcjonalny numer zadania: argument `npm start` i parametr `issue_key` w `bot.yml`; `updateComment` w kliencie Jira; kolejka uruchomień `queue: max`                                            | Decyzje użytkownika: dwie niezależne ścieżki, filtr `ISSUE_TYPES` obowiązuje w obu, Jira wysyła numer zadania. Haiku przekraczał 20 wyrazów, więc aplikacja je liczy i ponawia. Domyślna kolejka GitHuba trzyma jedno uruchomienie i gubiłaby numery zadań                                                                                           |
| 2026-12-30 | Zasady współpracy | Całość pracy robi Claude, bez pytania o podział zadań (reguła w CLAUDE.md)                                                                                                                     | Decyzja użytkownika                                                                                                                                                                                                                                                                                                                                  |
| 2026-12-30 | Zasady współpracy | Skill `ask-user`: pytania do użytkownika domyślnie przez `AskUserQuestion`, kiedy i jak pytać                                                                                                  | Decyzja użytkownika; w CLAUDE.md został skrót i odwołanie do skilla                                                                                                                                                                                                                                                                                  |
| 2026-12-30 | GitHub Actions    | `bot.yml` wskazuje aktualny schemat komentarzem `# $schema`                                                                                                                                    | Schemat wbudowany w WebStorm 2026.3 nie zna `queue` (GitHub dodał je 2026-05-07) i zgłaszał fałszywe ostrzeżenie. Adres musi zaczynać się od `www.schemastore.org`, bo `json.schemastore.org` IDE podmienia na swoją wbudowaną kopię                                                                                                                 |
| 2026-12-30 | Log argumentów    | `npm start` na początku wypisuje wszystkie argumenty wejściowe (`src/index.ts`), także błędne i puste                                                                                          | Tylko argumenty, bez zmiennych środowiskowych, bo są w nich sekrety, a logi na GitHubie są publiczne                                                                                                                                                                                                                                                 |
| 2026-12-30 | Log komentarzy    | ID każdego dodanego i zmienionego komentarza jest wypisywane od razu po zapisie w Jirze, w obu ścieżkach                                                                                       | Wcześniej przy obsłudze listy ID było dopiero po zmianie statusu, więc przepadało, gdy zmiana się nie udała                                                                                                                                                                                                                                          |
| 2026-12-30 | GitHub Actions    | Workflow `tests.yml`: testy przy każdym PR                                                                                                                                                     | Osobny plik, bo `bot.yml` ma sekrety i wspólną kolejkę. Zdarzenie `pull_request`, a nie `pull_request_target`, żeby kod z obcego PR nie miał dostępu do sekretów. Bez nowych zależności: te same przypięte akcje co w `bot.yml`                                                                                                                      |
| 2026-12-30 | Refactor          | Modele przeniesione z `src/<obszar>/models/` do wspólnego `src/models/<obszar>/`, ich testy do `tests/models/<obszar>/`; skill `model-layout` zaktualizowany                                   | Decyzja użytkownika, pierwszy krok refactoru. Zmieniły się tylko położenie plików i importy, działanie bez zmian                                                                                                                                                                                                                                     |
