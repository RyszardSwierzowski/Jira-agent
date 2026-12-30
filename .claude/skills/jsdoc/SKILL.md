---
name: jsdoc
description: Zasady opisywania kodu komentarzami JSDoc w projekcie Jira Agent. Użyj przy pisaniu, zmianie, refaktoryzacji lub review dowolnego pliku *.ts w src/ i tests/, zwłaszcza gdy powstaje lub zmienia się funkcja, metoda, klasa albo model. Każda aktualizacja funkcji wymaga sprawdzenia, czy trzeba zmienić jej JSDoc.
---

# JSDoc

Każdy plik `*.ts` ma komentarze JSDoc z krótkim opisem po polsku.

## Co opisujemy

| Element                                                                        | JSDoc    |
| ------------------------------------------------------------------------------ | -------- |
| Funkcja i metoda, także nieeksportowana, zagnieżdżona i przypisana do `const` | wymagany |
| `interface`, `type`, `class`, `enum` w `*.model.ts`                            | wymagany |
| Funkcje pomocnicze w `tests/`                                                  | wymagany |
| Pole modelu, parametr konstruktora, stała                                      | tylko gdy nazwa nie wystarcza |
| Krótkie callbacki (`map`, `find`, `catch`) oraz `describe` / `it`              | bez JSDoc |

## Jak pisać

1. Jedno zdanie, najlepiej w jednej linii, bezpośrednio nad deklaracją: `/** Pobiera zadanie po kluczu. */`
2. Zacznij od czasownika w 3. osobie: „Pobiera…”, „Zamienia…”, „Sprawdza…”. Modele opisuj rzeczownikiem: „Zadanie Jira…”.
3. Pisz, co funkcja robi i czego nie widać z sygnatury (wyjątki, skutki uboczne, ograniczenia API). Nie opisuj implementacji linia po linii.
4. Nie powtarzaj typów z TypeScriptu: bez `@type` i `@param {string}`.
5. `@param`, `@returns` i `@throws` dodawaj tylko, gdy wnoszą coś ponad nazwę i typ.

## Aktualizacja istniejącej funkcji

Każda zmiana funkcji, metody lub modelu obejmuje sprawdzenie jej JSDoc, także gdy zmiana wydaje się drobna. Przeczytaj opis i porównaj go z nowym kodem:

- Czy funkcja nadal robi to, co mówi opis?
- Czy zmieniły się parametry, wartości domyślne lub zwracany wynik?
- Czy zmieniły się rzucane błędy, skutki uboczne lub ograniczenia?
- Czy opisy funkcji, które ją wywołują, są nadal prawdziwe?

Jeśli coś się nie zgadza, popraw opis w tej samej zmianie. Jeśli opis jest nadal prawdziwy, zostaw go bez zmian. Nieaktualny opis jest gorszy niż brak.

## Przykład

```ts
/** Wczytuje i waliduje konfigurację; rzuca błąd z listą wszystkich niepoprawnych zmiennych. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
```

## Po zmianie

Uruchom `npm run lint`, `npm run typecheck` i `npx prettier --check src tests`.
