import type { AdfDoc, AdfParagraph } from '../models/jira/adf.model.js';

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

/** Buduje komentarz z przekreślonym poprzednim tekstem i nową treścią pod nim, od nowej linii. */
export function struckTextWithReplyToAdf(struck: string, reply: string): AdfDoc {
  const old: AdfParagraph[] = textToAdf(struck).content.map((paragraph) => ({
    ...paragraph,
    content: paragraph.content?.map((node) => ({ ...node, marks: [{ type: 'strike' }] })),
  }));
  return { type: 'doc', version: 1, content: [...old, ...textToAdf(reply).content] };
}
