# Jira Agent

Aplikacja Node.js + TypeScript, która reaguje na przypisanie zadania Jira do bota. Aktualny stan projektu (co działa, ograniczenia, budowa, dziennik) jest w [PLAN.md](PLAN.md). Przeczytaj go na początku sesji i aktualizuj po każdym postępie. Zapisuj w nim to, co jest zrobione, a nie plany.

## Zasady współpracy

- **Pytania do użytkownika zadawaj zawsze przez narzędzie `AskUserQuestion`**, nie jako zwykły tekst w odpowiedzi. Dotyczy to doprecyzowań, wyborów technologicznych i niejasności.
- **Przed każdą nową funkcją zapytaj przez `AskUserQuestion`, co robi użytkownik, a co Ty.** Podział zakresu decyduje użytkownik. Zapisz decyzję w PLAN.md.
- Użytkownik uczy się integracji z Jirą: tłumacz decyzje i nie rób za niego tego, co wybrał jako własny zakres.
- Odpowiadaj po polsku.
- Nie commituj i nie pushuj bez prośby.
- **Wartości tekstowe w konfiguracji zawsze zapisuj w apostrofach `'...'`**: w `.env`, `.env.example` i w sekcjach `env:` plików YAML, np. `TRIGGER_STATUS='Do zrobienia'`. Wyjątki: wyrażenia `${{ ... }}` w GitHub Actions i pliki JSON (tam wymagany jest cudzysłów `"`).
- Sekrety (API tokeny, klucze) nigdy w repozytorium; tylko `.env` (w `.gitignore`) lokalnie i GitHub Secrets w Actions.
