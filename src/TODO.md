# TODO

## Zamykanie Claude CLI razem z aplikacją

**Status:** do zrobienia, przed zlecaniem agentowi prawdziwych zadań.

### Problem

- Zamknięcie aplikacji nie zamyka Claude. Sprawdzone na Windowsie (2026-12-30): po zabiciu procesu aplikacji i po `process.exit()` `claude.exe` działał jeszcze po 15 s. Ctrl+C nie było testowane, ale aplikacja nie obsługuje sygnałów, więc spodziewamy się tego samego.
- `npm run dev` restartuje aplikację po zapisie pliku, więc zapis w trakcie obsługi zadania może dać ten sam efekt.
- Na Linuksie sygnał kończący aplikację (np. Ctrl+C) jest przekazywany do Claude, ale aplikacja nie czeka, aż Claude się zakończy. Na Windowsie nie ma żadnej obsługi.

### Skutki

- Claude pracuje, aż sam skończy: zużywa limit, a odpowiedź przepada.
- Zadanie zostaje w Jirze „W toku” bez komentarza i trzeba je ręcznie cofnąć do `TRIGGER_STATUS`.
- Dziś Claude nie ma narzędzi, więc niczego nie zepsuje. Z narzędziami mógłby dalej zmieniać pliki po zamknięciu aplikacji.

### Do zrobienia

- [ ] Po SIGINT (Ctrl+C) i SIGTERM zamknąć Claude z procesami potomnymi i dopiero wtedy zakończyć aplikację.
- [x] Zamykać całe drzewo procesów także na Linuksie po przekroczeniu limitu czasu (`killTree` w `src/claude/command.ts`).
- [ ] Potwierdzić to na prawdziwym Linuksie: dwa testy w `tests/claude/command.test.ts` są pomijane na Windowsie i uruchomią się dopiero w PR.
- [ ] Po przerwaniu nie zaczynać kolejnych zadań z listy.
- [ ] Testy: przerwanie w trakcie pracy nie zostawia procesu (Windows i Linux).

### Do decyzji

- Co zrobić z przerwanym zadaniem: zostawić „W toku” czy cofnąć do `TRIGGER_STATUS`. Propozycja: cofnąć, bo przerwanie jest świadome i kolejne uruchomienie podejmie zadanie od nowa.

### Ograniczenie

Nagłego zabicia aplikacji (np. z Menedżera zadań) nie da się obsłużyć w samej aplikacji, więc Claude może wtedy zostać w tle mimo poprawki.

## Sposób logowania

**Status:** zrobione (2027-01-01): `createLogger` w `src/utils/utils.ts`, bez nowej biblioteki, tekst zamiast JSON, adnotacje w GitHub Actions. Opis problemu dotyczy stanu sprzed zmiany.

### Problem

- Cała aplikacja loguje przez `console.log`, bez poziomów. Tylko błąd, który kończy aplikację, idzie przez `console.error` (`src/index.ts`, `src/cli.ts`); `console.warn` nie używamy wcale.
- Błąd jednego zadania z listy jest wypisywany tak samo jak zwykły postęp (`handleBotIssues` w `src/agent/agent-service.ts`), więc łatwo go przeoczyć.
- Tak samo sytuacje ostrzegawcze: pominięte zadanie i odrzucony, za długi żart (`writeJoke` w `src/agent/agent-service.ts`).
- Wpisy nie mają czasu ani poziomu, a numer zadania jest tylko w części z nich.

### Do sprawdzenia

- [x] Czy zostać przy `console`, czy użyć czegoś innego: własny mały moduł logowania albo biblioteka (np. `pino`, `winston`; wtedy skill `add-library`).
- [x] Jak oznaczać błędy i ostrzeżenia w GitHub Actions, np. adnotacjami `::error::` i `::warning::`, które widać w podsumowaniu uruchomienia.
- [x] Czy potrzebny jest format JSON, czy wystarczy czytelny tekst.

### Do zrobienia

- [x] Rozdzielić poziomy: info (postęp), warn (pominięcia, ponowienia), error (nieudane zadanie, błąd aplikacji).
- [x] Błędy i ostrzeżenia kierować na stderr, a zwykłe wpisy na stdout.
- [x] Zamienić parametr `log` w `src/agent/` na wspólny logger z poziomami, nadal podmieniany w testach.
- [x] Dodać czas i numer zadania do każdego wpisu.
- [x] Testy: nieudane zadanie loguje się jako błąd, a pominięte jako ostrzeżenie.

### Ograniczenie

Logi na GitHubie są publiczne, więc na żadnym poziomie nie wolno wypisywać tokenów ani zmiennych środowiskowych.

## Przepisanie projektu na angielski

**Status:** do zrobienia, najpierw decyzja o zakresie.

### Problem

- Nazwy w kodzie są po angielsku, ale JSDoc, komentarze, komunikaty, opisy testów i dokumentacja po polsku.

### Do decyzji

- Zakres: tylko kod (JSDoc, komentarze, opisy testów), czy także komunikaty w konsoli, dokumentacja (`README.md`, `AGENTS.md`, `REFACTOR.md`, `src/*.md`), `CLAUDE.md` i skille.
- Język komentarzy, które bot dodaje w Jirze, i poleceń dla Claude: to zmiana działania widoczna dla użytkowników Jiry.

### Do zrobienia

- [ ] Zmienić regułę w skillu `jsdoc` (dziś wymaga opisów po polsku), żeby nowy kod od razu powstawał po angielsku.
- [ ] Przepisać JSDoc i komentarze w `src/` i `tests/` oraz opisy testów.
- [ ] Przepisać pozostałe teksty z ustalonego zakresu; razem z komunikatami poprawić testy, które sprawdzają ich treść.

### Ograniczenie

Wartości `JiraStatus` (`src/models/jira/status.model.ts`) oraz `TRIGGER_STATUS` i `TARGET_STATUS` muszą zostać po polsku, dopóki konto bota ma polski język: API Jiry zwraca nazwy statusów w języku konta.

## Czytelne nazwy zmiennych

**Status:** do zrobienia.

### Problem

Część nazw nie mówi, do czego służy zmienna, i trzeba to odczytać z dalszego kodu. Przykłady (lista niepełna):

| Plik                                                 | Teraz                  | Co przechowuje                                                    | Propozycja                                          |
| ---------------------------------------------------- | ---------------------- | ----------------------------------------------------------------- | --------------------------------------------------- |
| `handleIssue` w `src/agent/agent-service.ts`         | `started`              | zadanie po zmianie statusu na „W toku”                            | `issueInProgress`                                   |
| `handleSelectedIssue` w `src/agent/agent-service.ts` | `started`, `finished`  | komentarze o rozpoczęciu i zakończeniu                            | `startComment`, `endComment`                        |
| `handleIssue` w `src/agent/agent-service.ts`         | `text`, `reason`       | treść komentarza, powód pominięcia                                | `commentText`, `skipReason`                         |
| `findBotIssues` w `src/agent/agent-service.ts`       | `wanted`, `ids`        | nazwa statusu wyzwalającego, id pasujących statusów               | `triggerStatusName`, `triggerStatusIds`             |
| `src/jira/client.ts`                                 | `wanted`               | nazwa statusu docelowego                                          | `targetStatusName`                                  |
| `writeJoke` w `src/agent/agent-service.ts`           | `words`                | liczba wyrazów, a nie wyrazy                                      | `wordCount`                                         |
| `describeAnswer` w `src/agent/agent-service.ts`      | `time`, `cost`         | czas w sekundach i koszt w dolarach, jako tekst                   | `durationSeconds`, `costUsd`                        |
| `src/index.ts`                                       | `me`                   | konto, do którego należy token                                    | `botAccount`                                        |
| `src/cli.ts`                                         | `need`                 | funkcja zwracająca wymagany argument                              | `requireArgument`                                   |
| `src/config/env.ts`                                  | `schema`, `c`          | schemat konfiguracji, sprawdzana konfiguracja                     | `configSchema`, `config`                            |
| wiele plików                                         | `key`, `run`, `s`, `t` | klucz zadania, funkcja uruchamiająca polecenie, status, przejście | `issueKey`, `commandRunner`, `status`, `transition` |

### Do zrobienia

- [ ] Przejrzeć zmienne, parametry i stałe w `src/` i `tests/` i zmienić nazwy, które nie mówią, do czego służą.
- [ ] Zapisać zasadę nazywania w skillu projektu, żeby nowy kod od razu ją spełniał.
- [ ] Po zmianie poprawić JSDoc, który odwołuje się do starych nazw.

### Ograniczenie

- Zmieniają się tylko nazwy, bez zmiany działania aplikacji.
- Bez zmian zostają nazwy narzucone z zewnątrz: zmienne środowiskowe (`.env`, `bot.yml`) oraz pola odpowiedzi Jiry i Claude CLI (np. `accountId`, `total_cost_usd`).
