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
