# Jira Agent – plan nauki i realizacji

> Dokument żywy. Aktualizowany po każdym etapie (checkboxy, dziennik, decyzje).
> Ostatnia aktualizacja: 2026-12-23 (etapy 0–1 ukończone; etap 2 czeka na test zapisu na żywo)

## 1. Cel

Aplikacja, która wykrywa **przypisanie zadania Jira do użytkownika-bota w określonym statusie** i wykonuje akcję.
Na start: **dodanie komentarza + zmiana statusu**. Docelowo: analiza zadania przez **Claude CLI** (`claude -p`).
Ma działać **lokalnie (localhost, Windows)** oraz **w GitHub Actions**.

## 2. Ustalenia z wywiadu

| Temat                | Decyzja                                                                                                                         |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Jira                 | Cloud, darmowy plan (home.atlassian.com), użytkownik jest adminem                                                               |
| Stack                | Node.js + TypeScript                                                                                                            |
| Mechanizm wykrywania | Poznać **oba**: webhook (push) i polling (JQL), porównać                                                                        |
| Doświadczenie        | Kilka lat programowania, REST API + tokeny OK; webhooki, Actions, tunele – do nauki                                             |
| AI                   | Aplikacja ma docelowo wywoływać Claude CLI                                                                                      |
| Tryb pracy           | Mieszany. **Przed każdym etapem pytam przez AskUserQuestion o podział zakresu: co robisz Ty, co ja. Decyzja należy do Ciebie.** |

## 3. Weryfikacja założeń (wykonalność)

| Założenie                                   | Werdykt            | Uwagi                                                                                                                                                                                                                                |
| ------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Wykryć przypisanie do bota w danym statusie | ✅ Wykonalne       | Webhook `jira:issue_updated` (changelog zawiera pole `assignee`) lub polling JQL: `assignee = "bot" AND status = "X"`                                                                                                                |
| Dodać komentarz i zmienić status            | ✅ Wykonalne       | `POST /rest/api/3/issue/{key}/comment` (treść w formacie ADF, nie zwykły tekst); status przez `GET/POST /issue/{key}/transitions` (zmiana statusu = wykonanie _transition_ po jego `id`, nie wpisanie nazwy)                         |
| Bot jako „użytkownik”                       | ⚠️ Z zastrzeżeniem | Jira Cloud nie ma darmowych kont-botów. Trzeba osobnego konta Atlassian (drugi e-mail, zajmuje 1 z 10 miejsc na planie Free) + jego API token. Alternatywa: konto serwisowe (service account) – do sprawdzenia, czy dostępne na Free |
| Działanie lokalne – webhook                 | ⚠️ Wymaga tunelu   | Jira Cloud nie dotrze do `localhost`. Potrzebny ngrok / cloudflared (publiczny URL → localhost)                                                                                                                                      |
| Działanie lokalne – polling                 | ✅ Bez tunelu      | Aplikacja sama pyta Jirę; opóźnienie = interwał                                                                                                                                                                                      |
| GitHub Actions – webhook                    | ⚠️ Nie wprost      | Runner jest tymczasowy, nie hostuje serwera. Wzorzec: Jira Automation → „Send web request” → GitHub `repository_dispatch` (wymaga PAT w nagłówku) → workflow uruchamia jednorazowy skrypt                                            |
| GitHub Actions – polling                    | ✅ Wykonalne       | `schedule: cron`, minimum 5 min, bywa opóźniany; na darmowych repo działa, ale to „prawie real-time”                                                                                                                                 |
| Claude CLI w aplikacji                      | ✅ Wykonalne       | `claude -p "…"` (tryb nieinteraktywny). Lokalnie logowanie kontem; w Actions potrzebny `ANTHROPIC_API_KEY` jako secret. Wymaga instalacji CLI na runnerze                                                                            |
| Jira Automation na Free                     | ⚠️ Limity          | Plan Free ma niski limit uruchomień reguł miesięcznie (zweryfikować aktualną wartość) – dobre do nauki, nie na produkcję                                                                                                             |

**Wniosek:** całość jest wykonalna. Jeden kod rdzenia (`handleIssue(issueKey)`) może być wywoływany z trzech wejść: serwer webhook (lokalnie + tunel), pętla polling (lokalnie) i jednorazowy skrypt w Actions. Dlatego architektura ma oddzielać **wejście** (jak dowiedzieć się o zdarzeniu) od **logiki** (co zrobić).

## 4. Architektura docelowa (szkic)

```
 [wejście]                         [rdzeń]                    [wyjście]
 webhook server (Express/Fastify) ┐
 polling loop (JQL)               ├─> handleIssue(key) ─────> Jira client (komentarz, transition)
 GitHub Actions (dispatch/cron)   ┘        │
                                           └─> (później) Claude CLI
 config: .env lokalnie, GitHub Secrets w Actions
```

Zasady: idempotencja (nie obsłużyć dwa razy tego samego zadania – np. po zmianie statusu lub etykiecie), sekrety nigdy w repo, logi z kluczem zadania.

### Biblioteki (zasada dla agentów)

- Do Jiry i GitHuba agenci używają **bibliotek oficjalnych**, jeśli istnieją.
- **GitHub:** `octokit` / `@octokit/rest` (API), `@actions/core` i `@actions/github` (kod w Actions).
- **Jira Cloud:** nie znamy oficjalnego klienta REST dla Node.js, więc zostaje własny klient (`src/jira/client.ts`) na oficjalnym REST API v3. Biblioteka społecznościowa (np. `jira.js`) tylko po wyraźnej zgodzie.
- Każda nowa zależność przechodzi przez skill `add-library` (podsumowanie i zgoda przed instalacją).

## 5. Plan etapów

Każdy etap: cel → zakres (dzielimy przez AskUserQuestion) → kryterium ukończenia.
Legenda wykonawcy: **T** = Ty, **J** = ja, **T+J** = razem. Kolumna „Kto” jest proponowana; ostateczny podział ustalamy przed etapem.

### Etap 0 – Przygotowanie środowiska Jira

- [x] Utworzyć projekt testowy w Jirze z workflow (np. To Do → In Progress → Done)
- [x] Założyć konto bota (drugi e-mail) i dodać do projektu
- [x] Wygenerować API token bota (id.atlassian.com → Security → API tokens)
- [x] Sprawdzić `GET /rest/api/3/myself` przez curl/Postman
- **Kryterium:** curl zwraca dane konta bota.
- **Zakres (decyzja zmieniona 2026-12-20):** Ty wykonujesz kroki w Jirze, ja mówię co dokładnie kliknąć/wpisać (bez czytania dokumentacji przez Ciebie). Weryfikacja wyniku i debugowanie – ja.

### Etap 1 – Szkielet projektu TypeScript

- [x] `package.json`, tsconfig, ESLint/Prettier, `.env.example`, `.gitignore`
- [x] Walidacja konfiguracji (zod) + test jednostkowy (`src/config/env.ts`)
- [x] Przegląd przez Ciebie i uzupełnienie lokalnego `.env` (aplikacja wstała z prawdziwym `.env`)
- **Kryterium:** `npm run dev` startuje i wczytuje config. **Kto:** J (szkielet) + T (przegląd).
- **Zakres (decyzja 2026-12-20):** szkielet robię ja, Ty przeglądasz i tworzysz lokalny `.env` z własnym tokenem.
- **Stan:** `typecheck`, `lint` i `test` przechodzą; `npm start` bez `.env` kończy się czytelnym błędem walidacji (zgodnie z założeniem).

### Etap 2 – Klient Jira (REST)

- [x] `getMyself`, `getIssue`, `searchIssues(jql)` (endpoint `/search/jql` – stary `/search` został wycofany)
- [x] `addComment` (ADF), `getTransitions`, `transitionIssue`
- [x] Obsługa błędów (401/403/404/429)
- [ ] Ręczny test zapisu na żywo: `comment` i `move` na zadaniu testowym (zrobi użytkownik)
- **Kryterium:** skrypt CLI dodaje komentarz i przenosi zadanie do wskazanego statusu. **Kto:** J (zmiana zakresu).
- **Zakres (decyzja zmieniona 2026-12-20):** cały etap 2 robi Claude, użytkownik przegląda. Wcześniej: użytkownik pisze, Claude prowadzi. Etap 1 zamknięty.
- **Stan:** kod w `src/jira/` (`client.ts`, `adf.ts`, `errors.ts`, modele w `models/`) i `src/cli.ts` (`npm run cli -- <komenda>`); 13 testów zielonych. Na żywo sprawdzone tylko odczyty (`getMyself`, `search`).

### Etap 3 – Rdzeń: `handleIssue`

- [ ] Reguły: czy zadanie jest przypisane do bota i w statusie wyzwalającym
- [ ] Akcja: komentarz + transition
- [ ] Idempotencja (np. status docelowy sam blokuje ponowne wyzwolenie)
- [ ] Testy jednostkowe (vitest) z mockiem klienta Jira
- **Kryterium:** testy zielone; ręczne wywołanie dla klucza zadania działa.

### Etap 4 – Polling (lokalnie)

- [ ] Pętla z JQL i interwałem, zabezpieczenie przed nakładaniem się cykli
- [ ] Graceful shutdown (Ctrl+C)
- **Kryterium:** przypisanie zadania botowi w Jirze → w ≤ interwał pojawia się komentarz i zmiana statusu.

### Etap 5 – Webhook (lokalnie + tunel)

- [ ] Serwer HTTP z endpointem `/webhook`
- [ ] Tunel (cloudflared lub ngrok), rejestracja webhooka w Jira (Settings → System → WebHooks) z filtrem JQL
- [ ] Filtrowanie zdarzeń po changelogu (zmiana `assignee` na bota), weryfikacja sekretu/podpisu
- [ ] Szybkie odpowiadanie 200 i przetwarzanie asynchroniczne
- **Kryterium:** reakcja natychmiast po przypisaniu. Porównanie z pollingiem (opóźnienie, złożoność, niezawodność) zapisane w dzienniku.

### Etap 6 – GitHub Actions

- [ ] Wariant A: workflow `schedule` (polling jednorazowy) + secrets
- [ ] Wariant B: Jira Automation → `repository_dispatch` → workflow
- [ ] Ręczne uruchomienie `workflow_dispatch` do debugowania
- **Kryterium:** oba warianty działają; spisane ograniczenia (opóźnienia crona, limity Automation).

### Etap 7 – Integracja Claude CLI

- [ ] Wywołanie `claude -p` z kontekstem zadania (tytuł, opis) z poziomu aplikacji
- [ ] Komentarz w Jirze z odpowiedzią modelu
- [ ] Lokalnie (logowanie kontem) oraz w Actions (`ANTHROPIC_API_KEY`)
- [ ] Limity: timeout, rozmiar promptu, koszt, brak automatycznych zmian w kodzie bez zgody
- **Kryterium:** bot odpowiada sensownym komentarzem na realnym zadaniu.

### Etap 8 – Utwardzenie (opcjonalnie)

- [ ] Retry z backoffem, obsługa limitów API, logowanie strukturalne
- [ ] README z instrukcją uruchomienia, CI (lint + testy)

## 6. Ryzyka i pytania otwarte

- Czy webhooki administracyjne na planie Free wspierają podpis HMAC? Zweryfikować w etapie 5 w dokumentacji i na żywo.
- Aktualny limit uruchomień Jira Automation na Free – zweryfikować przed etapem 6B.
- Claude CLI w Actions: koszty API i sposób uwierzytelnienia – decyzja przed etapem 7.

## 7. Dziennik postępów

| Data       | Etap       | Co zrobiono                                                                                                                                                                                    | Wnioski / decyzje                                                                                                                                                                                                                                                                              |
| ---------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-20 | Planowanie | Wywiad, weryfikacja wykonalności, powstał ten plan                                                                                                                                             | Całość wykonalna; kluczowe: konto bota, tunel dla webhooka, `repository_dispatch` dla Actions                                                                                                                                                                                                  |
| 2026-12-20 | Etap 0     | Ustalono zakres: Ty robisz manualnie                                                                                                                                                           | PLAN.md zostaje w katalogu głównym (nie w `.claude/`)                                                                                                                                                                                                                                          |
| 2026-12-20 | Etap 0     | **Etap 0 ukończony.** Projekt testowy, konto bota i token działają; `/myself` zwraca konto bota (`active: true`, `accountType: atlassian`). Zwykły alias/drugi e-mail wystarczył na konto bota | Token z zakresami nie działa przez `*.atlassian.net` (błąd „Client must be authenticated”) – używamy zwykłego tokenu; zakresy Classic (`read:jira-work`, `write:jira-work`, `read:jira-user`) + brama `api.atlassian.com/ex/jira/{cloudId}` dopiero w etapie 8. Adres bazowy trzymamy w `.env` |
| 2026-12-20 | Etap 0     | Zmiana zakresu: Ty klikasz, ja instruuję krok po kroku                                                                                                                                         | Punkty o wielu zadaniach naraz (częściowa awaria, izolacja błędów, równoległość) dopiszemy przed etapem 3                                                                                                                                                                                      |
| 2026-12-23 | Etap 2     | Układ kodu: testy w `tests/`, modele w `src/<obszar>/models/*.model.ts` (skille `test-layout`, `model-layout`)                                                                                 | Jira i GitHub: biblioteki oficjalne, jeśli istnieją; nowe zależności przez skill `add-library`                                                                                                                                                                                                 |

## 8. Materiały do nauki (do przejrzenia w odpowiednich etapach)

- Jira Cloud REST API v3: issues, comments, transitions, search/jql (developer.atlassian.com/cloud/jira/platform/rest/v3)
- Jira Cloud webhooks (jira:issue_updated, changelog, filtr JQL)
- Atlassian Document Format (ADF) – format komentarzy
- GitHub Actions: `schedule`, `workflow_dispatch`, `repository_dispatch`, secrets
- Claude Code CLI: tryb nieinteraktywny `-p`
- cloudflared / ngrok – quick tunnels
