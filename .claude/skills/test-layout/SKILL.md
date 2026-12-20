---
name: test-layout
description: Zasady umieszczania testów w projekcie Jira Agent. Użyj przy pisaniu, dodawaniu, przenoszeniu lub review testów (vitest) oraz gdy powstaje nowy plik w src/.
---

# Układ testów

Testy **nigdy** nie leżą w `src/`. Wszystkie są w `./tests`, a ich struktura katalogów **lustrzanie odpowiada** `./src`.

## Reguły

1. Test dla `src/<ścieżka>/<nazwa>.ts` ma ścieżkę `tests/<ścieżka>/<nazwa>.test.ts`.
   - `src/config/env.ts` → `tests/config/env.test.ts`
   - `src/jira/client.ts` → `tests/jira/client.test.ts`
2. Brak plików `*.test.ts` / `*.spec.ts` w `src/`. Nie twórz katalogów `__tests__`.
3. Importy z kodu produkcyjnego idą względną ścieżką do `src/` z rozszerzeniem `.js` (NodeNext), np. `../../src/jira/client.js`.
4. Pliki pomocnicze (fixtures, mocki) trzymaj w `tests/` w tym samym drzewie, np. `tests/jira/fixtures/`.
5. Nowy moduł w `src/` = nowy plik testu w odpowiednim miejscu `tests/` (pomijamy czyste typy/re-eksporty).
6. Narzędzia: vitest (`npm test`), typecheck obejmuje `src` i `tests` (`npm run typecheck`). Build (`tsconfig.build.json`) kompiluje tylko `src`.

## Po zmianie

Uruchom `npm run typecheck` i `npm test`. Jeśli znajdziesz test w `src/`, przenieś go (`git mv`) i popraw importy.
