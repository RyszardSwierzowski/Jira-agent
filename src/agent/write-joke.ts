import { askClaude } from '../claude/claude.js';
import type { ClaudeAnswer, ClaudeConfig } from '../models/claude/claude.model.js';
import type { CommandRunner } from '../models/claude/command.model.js';
import { describeAnswer } from './describe-answer.js';

const MAX_WORDS: number = 20;
const MAX_ATTEMPTS: number = 3;
// Model słabo liczy wyrazy, więc prosimy o mniej, niż wynosi limit.
const PROMPT: string = `Napisz po polsku jeden krótki żart słowny typu suchar, w jednej linii.
Ma mieć około 12 wyrazów, a nigdy więcej niż ${MAX_WORDS}.
Żart ma być uprzejmy i nadawać się do pracy. Zwróć sam żart, bez wstępu i bez formatowania.`;

/** Liczy wyrazy; samodzielne znaki, np. myślnik, nie są wyrazami. */
function countWords(text: string): number {
  return text.split(/\s+/).filter((part) => /[\p{L}\p{N}]/u.test(part)).length;
}

/**
 * Zleca Claude napisanie suchara do 20 wyrazów; za długi odrzuca i prosi o nowy, a po 3 próbach rzuca błąd.
 * Każdą odpowiedź ze statystykami przekazuje do `log`, domyślnie do konsoli.
 */
export async function writeJoke(
  key: string,
  config: ClaudeConfig,
  run?: CommandRunner,
  log: (message: string) => void = console.log,
): Promise<string> {
  for (let attempt: number = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const answer: ClaudeAnswer = await askClaude(PROMPT, config, run);
    log(describeAnswer(key, answer, config));
    const words: number = countWords(answer.text);
    if (words <= MAX_WORDS) return answer.text;
    log(`${key}: żart ma ${words} wyrazów (limit ${MAX_WORDS}), próba ${attempt}/${MAX_ATTEMPTS}`);
  }
  throw new Error(`${key}: Claude nie napisał żartu do ${MAX_WORDS} wyrazów`);
}
