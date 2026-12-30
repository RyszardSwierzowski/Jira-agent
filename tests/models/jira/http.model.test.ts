import { describe, expect, it } from 'vitest';
import { HttpStatus } from '../../../src/models/jira/http.model.js';

describe('HttpStatus', () => {
  it('ma kod i opis', () => {
    expect(HttpStatus.Forbidden.code).toBe(403);
    expect(HttpStatus.Forbidden.description).toBe('Brak uprawnień');
  });

  it('fromCode zwraca tę samą stałą dla znanego kodu', () => {
    expect(HttpStatus.fromCode(404)).toBe(HttpStatus.NotFound);
  });

  it('fromCode zachowuje nieznany kod', () => {
    expect(HttpStatus.fromCode(502)).toMatchObject({ code: 502, description: 'Nieznany status' });
  });
});
