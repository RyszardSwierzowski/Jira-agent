import { describe, expect, it } from 'vitest';
import { struckTextWithReplyToAdf } from '../../src/jira/adf.js';

describe('struckTextWithReplyToAdf', () => {
  it('przekreśla tylko poprzedni tekst, a nowy daje w osobnym akapicie', () => {
    expect(struckTextWithReplyToAdf('Stary', 'Nowy')).toEqual({
      type: 'doc',
      version: 1,
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Stary', marks: [{ type: 'strike' }] }],
        },
        { type: 'paragraph', content: [{ type: 'text', text: 'Nowy' }] },
      ],
    });
  });
});
