const SUBJECTS: string[] = [
  'Zielony kot',
  'Senny robot',
  'Mały smok',
  'Wesoły bocian',
  'Uparty jeż',
];
const VERBS: string[] = ['goni', 'maluje', 'podziwia', 'naprawia', 'testuje'];
const OBJECTS: string[] = [
  'stary rower',
  'wielką chmurę',
  'kwadratowe koło',
  'kosmiczny czajnik',
  'śpiewającą szafę',
];

/** Wybiera losowy element niepustej listy; `random` zwraca liczbę z przedziału [0, 1). */
function pick(items: string[], random: () => number): string {
  return items[Math.floor(random() * items.length)]!;
}

/** Składa losowe zdanie o długości 5 wyrazów; `random` pozwala ustalić wynik w testach. */
export function randomSentence(random: () => number = Math.random): string {
  return `${pick(SUBJECTS, random)} ${pick(VERBS, random)} ${pick(OBJECTS, random)}.`;
}
