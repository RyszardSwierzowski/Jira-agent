# TODO

## Zamykanie Claude CLI razem z aplikacją

**Status:** do zrobienia, przed zlecaniem agentowi prawdziwych zadań.

### Problem

- Zamknięcie aplikacji nie zamyka Claude. Sprawdzone na Windowsie (2026-12-30): po zabiciu procesu aplikacji i po `process.exit()` `claude.exe` działał jeszcze po 15 s. Ctrl+C nie było testowane, ale aplikacja nie obsługuje sygnałów, więc spodziewamy się tego samego.
- `npm run dev` restartuje aplikację po zapisie pliku, więc zapis w trakcie obsługi zadania może dać ten sam efekt.
- Na Linuksie po przekroczeniu limitu 120 s `killTree` (`src/claude/command.ts`) zamyka tylko powłokę, więc Claude może działać dalej (wniosek z kodu, niesprawdzone).

### Skutki

- Claude pracuje, aż sam skończy: zużywa limit, a odpowiedź przepada.
- Zadanie zostaje w Jirze „W toku” bez komentarza i trzeba je ręcznie cofnąć do `TRIGGER_STATUS`.
- Dziś Claude nie ma narzędzi, więc niczego nie zepsuje. Z narzędziami mógłby dalej zmieniać pliki po zamknięciu aplikacji.

### Do zrobienia

- [ ] Po SIGINT (Ctrl+C) i SIGTERM zamknąć Claude z procesami potomnymi i dopiero wtedy zakończyć aplikację.
- [ ] Zamykać całe drzewo procesów także na Linuksie, również po przekroczeniu limitu czasu.
- [ ] Po przerwaniu nie zaczynać kolejnych zadań z listy.
- [ ] Testy: przerwanie w trakcie pracy nie zostawia procesu (Windows i Linux).

### Do decyzji

- Co zrobić z przerwanym zadaniem: zostawić „W toku” czy cofnąć do `TRIGGER_STATUS`. Propozycja: cofnąć, bo przerwanie jest świadome i kolejne uruchomienie podejmie zadanie od nowa.

### Ograniczenie

Nagłego zabicia aplikacji (np. z Menedżera zadań) nie da się obsłużyć w samej aplikacji, więc Claude może wtedy zostać w tle mimo poprawki.

## Sposób logowania

**Status:** do weryfikacji, potem decyzja.

### Problem

- Cała aplikacja loguje przez `console.log`, bez poziomów. Tylko błąd, który kończy aplikację, idzie przez `console.error` (`src/index.ts`, `src/cli.ts`); `console.warn` nie używamy wcale.
- Błąd jednego zadania z listy jest wypisywany tak samo jak zwykły postęp (`src/agent/handle-bot-issues.ts`), więc łatwo go przeoczyć.
- Tak samo sytuacje ostrzegawcze: pominięte zadanie i odrzucony, za długi żart (`src/agent/write-joke.ts`).
- Wpisy nie mają czasu ani poziomu, a numer zadania jest tylko w części z nich.

### Do sprawdzenia

- [ ] Czy zostać przy `console`, czy użyć czegoś innego: własny mały moduł logowania albo biblioteka (np. `pino`, `winston`; wtedy skill `add-library`).
- [ ] Jak oznaczać błędy i ostrzeżenia w GitHub Actions, np. adnotacjami `::error::` i `::warning::`, które widać w podsumowaniu uruchomienia.
- [ ] Czy potrzebny jest format JSON, czy wystarczy czytelny tekst.

### Do zrobienia

- [ ] Rozdzielić poziomy: info (postęp), warn (pominięcia, ponowienia), error (nieudane zadanie, błąd aplikacji).
- [ ] Błędy i ostrzeżenia kierować na stderr, a zwykłe wpisy na stdout.
- [ ] Zamienić parametr `log` w `src/agent/` na wspólny logger z poziomami, nadal podmieniany w testach.
- [ ] Dodać czas i numer zadania do każdego wpisu.
- [ ] Testy: nieudane zadanie loguje się jako błąd, a pominięte jako ostrzeżenie.

### Ograniczenie

Logi na GitHubie są publiczne, więc na żadnym poziomie nie wolno wypisywać tokenów ani zmiennych środowiskowych.
