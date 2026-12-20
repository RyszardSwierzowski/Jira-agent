import type { AdfDoc, AdfParagraph } from './models/adf.model.js';

/**
 * Atlassian Document Format – komentarze w API v3 nie przyjmują zwykłego tekstu.
 * Każda linia tekstu to osobny akapit; pusta linia to pusty akapit.
 */
export function textToAdf(text: string): AdfDoc {
  const content: AdfParagraph[] = text
    .split(/\r?\n/)
    .map((line): AdfParagraph =>
      line === ''
        ? { type: 'paragraph' }
        : { type: 'paragraph', content: [{ type: 'text', text: line }] },
    );
  return { type: 'doc', version: 1, content };
}
