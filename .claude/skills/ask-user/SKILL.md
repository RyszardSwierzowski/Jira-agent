---
name: ask-user
description: Jak zadawać pytania użytkownikowi w projekcie Jira Agent. Użyj ZAWSZE, zanim o coś zapytasz, czyli przy niejasnych wymaganiach, wyborze rozwiązania lub technologii, prośbie o zgodę oraz gdy chcesz zakończyć odpowiedź pytaniem lub propozycją dalszych prac.
---

# Pytania do użytkownika

Domyślnie każde pytanie zadawaj przez narzędzie `AskUserQuestion`, a nie jako tekst w odpowiedzi. Dotyczy to też pytań na końcu odpowiedzi, np. „Czy mam poprawić README?”.

## Kiedy pytać

| Sytuacja                                                                          | Co zrobić                            |
| --------------------------------------------------------------------------------- | ------------------------------------ |
| Wymaganie można rozumieć na kilka sposobów, a wynik byłby inny                    | zapytaj                              |
| Wybór technologii, nowa zależność (skill `add-library`), koszt lub bezpieczeństwo | zapytaj                              |
| Zapis w prawdziwej Jirze, commit, push, usunięcie cudzych plików                  | zapytaj, jeśli użytkownik nie zlecił |
| Odpowiedź jest w kodzie, AGENTS.md lub dokumentacji                                 | sprawdź, nie pytaj                   |
| Jest oczywiste rozwiązanie, które łatwo zmienić                                   | wybierz je i napisz o tym            |
| Podział pracy                                                                     | nie pytaj, całość robi Claude        |

## Jak pytać

1. Najpierw przeczytaj kod i dokumentację, potem pytaj. Zbierz pytania i zadaj je w jednym wywołaniu (najwyżej 4), przed rozpoczęciem pracy.
2. Pisz po polsku i tak, żeby pytanie było zrozumiałe samo: użytkownik może nie widzieć wcześniejszego tekstu. Podaj, czego dotyczy i co już ustalono.
3. Daj od 2 do 4 różnych opcji. Przy każdej opisz skutek wyboru, także wady.
4. Rekomendowaną opcję daj jako pierwszą, z dopiskiem „(Recommended)”. Nie dodawaj opcji „Inne”, narzędzie robi to samo.
5. `multiSelect` włącz tylko wtedy, gdy opcje można łączyć.
6. Nigdy nie proś o sekrety (tokeny, hasła).

## Po odpowiedzi

- Przeczytaj całą odpowiedź: użytkownik często wpisuje własną treść, która zmienia lub rozszerza zakres. Ona jest ważniejsza niż opcje.
- Jeśli użytkownik odrzuci pytanie, nie ponawiaj go w tej samej formie.
- Ważne decyzje zapisz w dzienniku AGENTS.md.

## Wyjątek

Zwykłym tekstem pytaj tylko wtedy, gdy narzędzie jest niedostępne.
