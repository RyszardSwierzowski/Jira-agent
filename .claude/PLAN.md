# PLAN — jira-agent

Wspólny plan działania dla ludzi i agentów. **Czytaj przed rozpoczęciem pracy, aktualizuj po jej zakończeniu.**

## Zasady aktualizacji

1. Przed startem zadania zmień jego status na `[~]` i wpisz się w kolumnie **Kto** (np. `claude-session-xyz`, `@login`).
   Nie bierz zadania, które ma status `[~]` i innego wykonawcę.
2. Po zakończeniu: status `[x]`, dopisz datę (YYYY-MM-DD) i jednozdaniową notatkę w **Uwagi** (co zrobiono, gdzie, ewentualne PR/commit).
3. Zablokowane zadanie: status `[!]` i powód w **Uwagi**. Nie usuwaj zadań — co najwyżej oznacz `[-]` (porzucone) z uzasadnieniem.
4. Nowe zadania dopisuj na końcu właściwej sekcji z kolejnym wolnym ID (`P1-07`, `P2-04`…). ID się nie zmienia ani nie jest używane ponownie.
5. Zależności podawaj w kolumnie **Zależy od**. Nie zaczynaj zadania, dopóki zależności nie mają `[x]`.
6. Każda zmiana w kodzie musi zostawić zielone: `pnpm build`, `pnpm lint`, `pnpm test`.
7. Ważne decyzje dopisuj do sekcji **Dziennik decyzji** (najnowsze na górze).

Legenda statusów: `[ ]` do zrobienia · `[~]` w toku · `[x]` zrobione · `[!]` zablokowane · `[-]` porzucone

---

## P0 — Szkielet (zrobione)

| ID    | Status | Zadanie                                                                                       | Zależy od | Kto    | Uwagi                                   |
| ----- | ------ | --------------------------------------------------------------------------------------------- | --------- | ------ | --------------------------------------- |
| P0-01 | [x]    | Konfiguracja projektu: pnpm, TS strict ESM, ESLint flat + Prettier, Vitest                    | —         | claude | 2026-11-12                              |
| P0-02 | [x]    | `config/env.ts` — walidacja env (zod)                                                         | P0-01     | claude | 2026-11-12                              |
| P0-03 | [x]    | `jira/client.ts` (ticket, komentarz ADF, przejście statusu) + `jira/adf-to-md.ts`            | P0-01     | claude | 2026-11-12; jira.js 5.x (`Version3Client`) |
| P0-04 | [x]    | `git/workspace.ts` — shallow clone docs + app, gałąź `agent/<KEY>-<slug>`                     | P0-01     | claude | 2026-11-12                              |
| P0-05 | [x]    | `agent/claude.ts` + `agent/prompt.ts`                                                         | P0-01     | claude | 2026-11-12; prompt przez stdin          |
| P0-06 | [x]    | `github/pr.ts` — idempotencja, push tylko `agent/*`, draft PR                                 | P0-04     | claude | 2026-11-12                              |
| P0-07 | [x]    | `pipeline/run-ticket.ts` + `cli.ts`                                                           | P0-02..06 | claude | 2026-11-12; błędy → komentarz w Jirze   |
| P0-08 | [x]    | Testy jednostkowe `adf-to-md` i `prompt`                                                      | P0-03, P0-05 | claude | 2026-11-12; 19 testów                |
| P0-09 | [x]    | Dockerfile, `.github/workflows/agent.yml`, `.env.example`, `CLAUDE.md`, `README.md`          | P0-07     | claude | 2026-11-12; nieuruchamiane              |

## P1 — Uruchomienie (najbliższe kroki)

| ID    | Status | Zadanie                                                                                                   | Zależy od    | Kto | Uwagi                                         |
| ----- | ------ | --------------------------------------------------------------------------------------------------------- | ------------ | --- | --------------------------------------------- |
| P1-01 | [ ]    | Commit szkieletu na gałęzi roboczej i push do GitHuba                                                     | —            |     | wymaga zgody właściciela repo                 |
| P1-02 | [ ]    | Utworzyć testowe repo docs i app (lub wskazać istniejące) + testowy projekt/ticket w Jirze                | —            |     | decyzja człowieka                             |
| P1-03 | [ ]    | Uzupełnić lokalny `.env` i wykonać pierwszy przebieg `pnpm agent <KEY>` end-to-end                        | P1-02        |     | sprawdzić: komentarz, PR draft, status        |
| P1-04 | [ ]    | Dopasować `DEFAULT_ALLOWED_TOOLS` (`src/agent/claude.ts`) do stacku aplikacji                             | P1-03        |     |                                               |
| P1-05 | [ ]    | Ustalić `VALIDATE_COMMANDS` dla repo aplikacji (z instalacją zależności)                                  | P1-02        |     | świeży clone nie ma `node_modules`            |
| P1-06 | [ ]    | Zbudować i uruchomić obraz Dockera lokalnie (`docker run --env-file .env ...`)                            | P1-03        |     | sprawdzić pnpm przez corepack jako user `node` |
| P1-07 | [ ]    | Ustawić Secrets/Variables w GitHubie (w tym `AGENT_GITHUB_TOKEN` jako PAT)                                | P1-01        |     | lista w README                                |
| P1-08 | [ ]    | Test workflow przez ręczny `repository_dispatch` (curl z README)                                          | P1-06, P1-07 |     |                                               |
| P1-09 | [ ]    | Skonfigurować regułę Jira Automation (Issue assigned → Send web request)                                  | P1-08        |     | instrukcja w README                           |

## P2 — Utwardzenie

| ID    | Status | Zadanie                                                                                                  | Zależy od | Kto | Uwagi                                             |
| ----- | ------ | -------------------------------------------------------------------------------------------------------- | --------- | --- | ------------------------------------------------- |
| P2-01 | [ ]    | Obsłużyć istniejącą zdalną gałąź `agent/<KEY>-*` bez PR (obecnie push się nie powiedzie)                 | P1-03     |     | opcje: `--force-with-lease` na `agent/*` lub nowa nazwa |
| P2-02 | [ ]    | Testy jednostkowe `pipeline/run-ticket.ts` z mockami Jira/GitHub/Claude                                  | —         |     | wymaga wydzielenia zależności (DI)               |
| P2-03 | [ ]    | Testy `github/pr.ts` (`assertAgentBranch`, `buildPrBody`, `findExistingPr`) i `git/workspace.ts` (`slugify`) | —     |     |                                                   |
| P2-04 | [ ]    | CI dla tego repo: workflow `build + lint + test` na PR                                                   | P1-01     |     |                                                   |
| P2-05 | [ ]    | Dołączać koszt/liczbę tur Claude do komentarza w Jirze i opisu PR                                        | P1-03     |     | dane są już w `ClaudeResult`                      |
| P2-06 | [ ]    | Retry z backoffem dla wywołań Jira/GitHub (429/5xx)                                                       | —         |     |                                                   |

## Backlog / pomysły (do decyzji)

| ID    | Status | Zadanie                                                                       | Uwagi |
| ----- | ------ | ----------------------------------------------------------------------------- | ----- |
| B-01  | [ ]    | Obsługa komentarzy review z PR → ponowne uruchomienie agenta na tej samej gałęzi |       |
| B-02  | [ ]    | Wiele repo aplikacji (mapowanie projekt Jira → repo)                          |       |

---

## Dziennik decyzji

- **2026-11-12** — jira.js przypięte do 5.x: v6 usunęła `Version3Client`, którego wymaga specyfikacja.
- **2026-11-12** — TypeScript przypięty do ~6.0: typescript-eslint nie wspiera jeszcze TS 7.
- **2026-11-12** — `Spec: docs/...` → prefiks `docs/` oznacza katalog główny `DOCS_REPO`; ścieżki z `..` są odrzucane.
- **2026-11-12** — Kolejność: commit → walidacja → push, aby artefakty walidacji nie trafiały do commita.
- **2026-11-12** — Idempotencja: wyszukiwanie otwartego PR z gałęzią `agent/<KEY>-*` (start + tuż przed pushem); zamknięty PR pozwala na ponowny przebieg.
- **2026-11-12** — Dodane opcjonalne env: `JIRA_STATUS_IN_PROGRESS`, `JIRA_STATUS_DONE`, `LOG_LEVEL`.
