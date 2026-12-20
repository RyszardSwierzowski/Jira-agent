export interface AdfDoc {
  type: 'doc';
  version: 1;
  content: AdfParagraph[];
}

export interface AdfParagraph {
  type: 'paragraph';
  content?: { type: 'text'; text: string }[];
}
