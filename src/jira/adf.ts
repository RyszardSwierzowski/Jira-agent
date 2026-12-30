import type { AdfDoc, AdfParagraph } from './models/adf.model.js';

/**
 * Zamienia zwykły tekst na Atlassian Document Format, wymagany w komentarzach API v3.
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
