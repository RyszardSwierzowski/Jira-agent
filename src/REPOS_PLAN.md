# Plan: pobieranie repozytoriów przy starcie

**Status:** plan z 2026-12-30, nic z niego nie jest jeszcze zrobione. Decyzje z sekcji „Do decyzji” to propozycje, których użytkownik jeszcze nie zatwierdził.

## Cel

Po starcie aplikacja pobiera dwa repozytoria:

- **specyfikacja**: tylko do odczytu, Claude czyta z niej wymagania;
- **repo docelowe**: do modyfikacji, Claude zmienia w nim kod w ramach zadania z Jiry.

Założenia: oba repozytoria są na GitHubie, a pobieranie działa tak samo lokalnie (Windows) i w GitHub Actions (Linux, [bot.yml](../.github/workflows/bot.yml)).

## Katalog roboczy

Aplikacja używa zwykłego `git` i katalogu **poza projektem** (przykład z Windowsa; w Actions będzie to podkatalog `runner.temp`):

```
C:\jira-agent-work\
  spec\            specyfikacja: płytki klon, przy każdym starcie wyrównywany do zdalnej wersji
  target\          repo docelowe: pełny klon, w którym nikt bezpośrednio nie pracuje
  tasks\KAN-12\    osobny katalog (git worktree) i gałąź na każde zadanie
```

Dlaczego poza projektem: wewnątrz `Jira-agent` ESLint, Prettier i Vitest objęłyby cudzy kod, a Claude miałby blisko plik `.env` i mógłby wczytać `CLAUDE.md` tego projektu.

### Nowe zmienne (`.env`, a w Actions `bot.yml`)

| Zmienna              | Znaczenie                                            |
| -------------------- | ---------------------------------------------------- |
| `SPEC_REPO_URL`      | adres repo ze specyfikacją                           |
| `SPEC_REPO_REF`      | gałąź lub tag specyfikacji                           |
| `TARGET_REPO_URL`    | adres repo docelowego; inny niż `SPEC_REPO_URL`      |
| `TARGET_REPO_BRANCH` | gałąź, od której zaczynają się gałęzie zadań         |
| `WORKSPACE_DIR`      | katalog roboczy; musi leżeć poza katalogiem projektu |

## Przebieg startu

1. Konfiguracja i logowanie do Jiry, jak dziś.
2. Specyfikacja: za pierwszym razem `clone --depth 1`, później `fetch`, `reset --hard` i `clean`. Lokalne zmiany znikają celowo.
3. Repo docelowe: za pierwszym razem pełny `clone`, później tylko `fetch`. Bez `reset`, bo mógłby skasować pracę agenta.
4. Log z SHA obu repozytoriów.
5. Obsługa zadań.

Błąd w punktach 2–3 kończy aplikację, zanim jakiekolwiek zadanie trafi do „W toku”.
Tak samo mają działać komendy `handle` i `handle-all`; pozostałe komendy (np. `me`, `search`) nie pobierają repozytoriów.

## Ochrona specyfikacji przed zapisem

| Poziom                                                | Przed czym chroni                    | Ograniczenie                                   |
| ----------------------------------------------------- | ------------------------------------ | ---------------------------------------------- |
| Token GitHub z samym odczytem specyfikacji            | przed wypchnięciem zmian             | nie chroni plików na dysku                     |
| `reset --hard` i `clean` przy starcie                 | przed trwałym zepsuciem kopii        | działa dopiero przy następnym starcie          |
| Reguła Claude CLI blokująca `Edit` w katalogu `spec\` | przed edycją wbudowanymi narzędziami | nie obejmuje skryptów uruchamianych przez Bash |
| Kontener z montowaniem `:ro`                          | także przed skryptami                | wymaga Dockera                                 |

- `--add-dir` daje według dokumentacji odczyt **i zapis**, więc sam nie wystarczy: potrzebna jest osobna reguła blokująca.
- Sandbox Claude działa na macOS, Linuksie i WSL2, ale nie na natywnym Windowsie. Pomógłby więc w Actions, a lokalnie nie.
- Na początek Claude dostaje tylko `Read, Grep, Glob, Edit, Write`, bez Basha, i trzy pierwsze poziomy ochrony. Kontener będzie potrzebny, gdy agent ma sam uruchamiać testy.

## Na co uważać

- **Uruchamianie gita:** `runCommand` (`src/claude/command.ts`) działa przez powłokę, w katalogu tymczasowym i z domyślnym limitem 120 s. Git ma dostać osobną funkcję bez powłoki, z argumentami w tablicy.
- **Octokit** nie klonuje repozytoriów; przyda się dopiero do pull requestów (nowa zależność: skill `add-library`).
- **Git Credential Manager** jest skonfigurowany na komputerze użytkownika, więc lokalnie można zacząć bez tokenu. Git działa wtedy na koncie użytkownika, więc GitHub nie zablokuje zapisu do specyfikacji, jeśli to konto ma do niej prawo zapisu.
- **Token GitHub:** tylko w `.env` albo w GitHub Secrets, nigdy w adresie repo (git zapisałby go w `.git/config`). Trzeba go też usunąć ze środowiska Claude; dziś usuwany jest tylko `JIRA_API_TOKEN`.
- **Pytanie o hasło** może zawiesić start, więc tryb interaktywny gita ma być wyłączony.
- **`--safe-mode`** wyłącza także `CLAUDE.md`, więc Claude nie pozna zasad z repo docelowego. Do rozwiązania w etapie 4.
- **Długie ścieżki na Windowsie:** krótki katalog roboczy i `core.longpaths=true` dla poleceń gita.

## GitHub Actions

- **Serwer jest jednorazowy:** oba repozytoria są klonowane przy każdym uruchomieniu, a katalogi zadań znikają po jego zakończeniu. Praca, której aplikacja nie wypchnie, przepada, więc etap 4 ma tam sens dopiero razem z etapem 5.
- **Logowanie:** nie ma tam Credential Managera, a wbudowany `GITHUB_TOKEN` obejmuje tylko repozytorium z workflow. Prywatne repozytoria i push wymagają osobnych tokenów w GitHub Secrets.
- **Logi są publiczne**, a aplikacja wypisuje w nich odpowiedzi Claude. Gdy Claude zacznie czytać prywatną specyfikację lub kod, ich fragmenty mogą trafić do logów.
- **Limit 15 minut** w `bot.yml` obejmuje instalację, klonowanie i wszystkie zadania z listy.

## Etapy

- [ ] **1. Pobieranie:** oba repozytoria przy starcie, bez zmian w Claude.
- [ ] **2. Odczyt:** Claude czyta specyfikację i opis zadania, a komentarz zawiera SHA specyfikacji.
- [ ] **3. Zamykanie Claude razem z aplikacją** ([TODO.md](TODO.md)) i dłuższy limit czasu. Musi być przed etapem 4, bo osierocony proces mógłby dalej zmieniać pliki.
- [ ] **4. Zmiany:** Claude zmienia kod w `tasks\<KLUCZ>`, a aplikacja robi commit.
- [ ] **5. Push i pull request:** wykonuje je aplikacja (PR przez Octokit), więc Claude nie potrzebuje tokenu.

## Do decyzji

| Decyzja                                    | Propozycja                                                                                     |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| Podział pracy przy każdym etapie           | do ustalenia przed kodowaniem                                                                  |
| Logowanie do GitHuba                       | lokalnie na start Credential Manager; w Actions i przed etapem 5 osobny token dla każdego repo |
| Wersja specyfikacji                        | najnowsza z wybranej gałęzi, z SHA w komentarzu                                                |
| Zadanie wraca, a jego katalog już istnieje | czysty: praca na tej samej gałęzi; z niezapisanymi zmianami: błąd i niczego nie kasujemy       |
| Zadanie wraca w Actions (katalogu nie ma)  | praca na gałęzi zadania pobranej z GitHuba, jeśli została wypchnięta                           |
| Prywatna treść w publicznych logach        | w Actions nie wypisywać odpowiedzi Claude, jeśli któreś repo jest prywatne                     |
| Brak sieci przy starcie                    | przerwać, zamiast pracować na starej specyfikacji                                              |
