/**
 * Odczytuje opcjonalny numer zadania z argumentu aplikacji; brak lub pusty tekst daje `undefined`.
 * Rzuca błąd, gdy tekst nie wygląda jak klucz Jiry, żeby literówka nie uruchomiła obsługi całej listy.
 */
export function parseIssueKey(value: string | undefined): string | undefined {
  const key: string = value?.trim().toUpperCase() ?? '';
  if (key === '') return undefined;
  if (!/^[A-Z][A-Z0-9_]*-[1-9][0-9]*$/.test(key)) {
    throw new Error(`Niepoprawny numer zadania: "${value}". Oczekiwany format: KAN-4`);
  }
  return key;
}
