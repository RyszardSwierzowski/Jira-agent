/** Zamienia tekst na liczbę; brak wartości, pusty tekst i wartość niebędąca skończoną liczbą dają `undefined`. */
export function getNumberOrUndefined(value: string | null | undefined): number | undefined {
  // Number(null) i Number('') dają 0, więc brak wartości wyglądałby jak zero.
  if (!value?.trim()) return undefined;
  const parsedNumber: number = Number(value);
  return Number.isFinite(parsedNumber) ? parsedNumber : undefined;
}
