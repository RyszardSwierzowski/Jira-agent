/** Dokument w formacie ADF, czyli treść komentarza w API v3. */
export interface AdfDoc {
  type: 'doc';
  version: 1;
  content: AdfParagraph[];
}

/** Akapit ADF; brak `content` oznacza pusty akapit. */
export interface AdfParagraph {
  type: 'paragraph';
  content?: AdfText[];
}

/** Fragment tekstu ADF; `marks` to formatowanie, na razie tylko przekreślenie. */
export interface AdfText {
  type: 'text';
  text: string;
  marks?: { type: 'strike' }[];
}
