---
name: add-library
description: Procedura dodawania nowej biblioteki do projektu. Użyj ZAWSZE przed npm install / npm i, przed edycją dependencies lub devDependencies w package.json, przed dodaniem akcji GitHub (uses:) w workflow oraz gdy proponujesz nową zależność.
---

# Dodawanie nowej biblioteki

Najpierw podsumowanie, potem zgoda użytkownika, dopiero potem instalacja. Bez zgody nie uruchamiaj `npm install`, nie edytuj `package.json` i nie dodawaj `uses:` w workflow.

## 1. Sprawdź fakty

Nie opieraj się na pamięci. Sprawdź w rejestrze i repozytorium:

- `npm view <pakiet> version time maintainers repository.url license deprecated dependencies scripts`
- repozytorium: czy zgadza się z pakietem, data ostatniego wydania, otwarte zgłoszenia bezpieczeństwa
- znane podatności (GitHub Advisory Database); po instalacji `npm audit`
- nazwa pakietu: czy to nie literówka lub podszywanie się pod popularny pakiet

Czego nie udało się sprawdzić, opisz jako niesprawdzone.

Dla Jiry i GitHuba obowiązuje zasada z AGENTS.md: biblioteka oficjalna ma pierwszeństwo.

## 2. Przygotuj podsumowanie

| Punkt          | Co napisać                                                                                  |
| -------------- | ------------------------------------------------------------------------------------------- |
| Po co          | jaki problem w tym projekcie rozwiązuje                                                     |
| Co robi        | krótko, jakie funkcje faktycznie wykorzystamy                                               |
| Autor          | kto utrzymuje; oficjalna (firma, której API dotyczy) czy społecznościowa                    |
| Bezpieczeństwo | podatności, skrypty instalacyjne, liczba zależności, aktywność, licencja, dostęp do sekretów |
| Alternatywy    | inne biblioteki oraz wariant bez biblioteki (wbudowane API Node, własny kod), z wadami      |
| Rekomendacja   | dodać czy nie i dlaczego                                                                    |

## 3. Zapytaj o zgodę

Pokaż podsumowanie i zapytaj przez `AskUserQuestion`. Treść pytania ma być zrozumiała bez wcześniejszego tekstu.

## 4. Po zgodzie

1. Zainstaluj (`npm install <pakiet>` lub `npm install -D <pakiet>`). Akcje GitHub przypinaj do pełnego SHA commita.
2. Uruchom `npm audit`, `npm run typecheck`, `npm run lint`, `npm test`.
3. Dopisz decyzję w dzienniku AGENTS.md (pakiet, powód, odrzucone alternatywy).
