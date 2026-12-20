---
name: model-layout
description: Podział kodu w src/ na implementację (*.ts) i modele (src/<obszar>/models/*.model.ts). Użyj przy pisaniu, dodawaniu, refaktoryzacji lub review plików w src/, zwłaszcza gdy pojawia się interface, type, class lub enum.
---

# Układ plików w src/

Kod w `src/` dzieli się na dwa poziomy.

| Poziom        | Zawartość                                    | Nazwa pliku  | Miejsce                               |
| ------------- | -------------------------------------------- | ------------ | ------------------------------------- |
| Implementacja | funkcje, stałe, logika                       | `*.ts`       | `src/<obszar>/`, np. `src/jira/`      |
| Modele        | wszystkie `interface`, `type`, `class`, `enum` | `*.model.ts` | `src/<obszar>/models/`, np. `src/jira/models/` |

## Reguły

1. Plik implementacji nie deklaruje `interface`, `type`, `class` ani `enum`, także nieeksportowanych.
2. Modele z `src/<obszar>/<nazwa>.ts` trafiają do `src/<obszar>/models/<nazwa>.model.ts`.
   - `src/jira/adf.ts` → `src/jira/models/adf.model.ts`
3. Modele są grupowane tematycznie: każdy obszar ma własny katalog `models/`. Nie twórz wspólnego `src/models/`.
4. Implementacja importuje modele bezpośrednio z pliku modelu, bez re-eksportów. Ścieżka względna z rozszerzeniem `.js`, np. `./models/adf.model.js`.
5. Same typy importuj przez `import type`. Klasy tworzone lub sprawdzane przez `instanceof` importuj zwykłym `import`.
6. Typ wyprowadzony z implementacji (np. `ReturnType<typeof createX>`) też jest modelem; w pliku modelu użyj `import type`, żeby nie powstał cykl w czasie działania.

## Testy

Obowiązuje skill `test-layout`. Modele zawierające tylko typy nie mają testów. Model z logiką (klasa) ma test w `tests/<obszar>/models/<nazwa>.model.test.ts`.

## Po zmianie

Uruchom `npm run typecheck`, `npm run lint` i `npm test`.
