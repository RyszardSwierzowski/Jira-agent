/** Status HTTP z kodem i opisem; znane statusy są stałymi klasy, np. `HttpStatus.NotFound`. */
export class HttpStatus {
  static readonly Ok: HttpStatus = new HttpStatus(200, 'OK');
  static readonly Created: HttpStatus = new HttpStatus(201, 'Utworzono');
  static readonly NoContent: HttpStatus = new HttpStatus(204, 'Wykonano, brak treści');
  static readonly Unauthorized: HttpStatus = new HttpStatus(401, 'Zły e-mail lub token');
  static readonly Forbidden: HttpStatus = new HttpStatus(403, 'Brak uprawnień');
  static readonly NotFound: HttpStatus = new HttpStatus(404, 'Nie istnieje lub brak dostępu');
  static readonly TooManyRequests: HttpStatus = new HttpStatus(429, 'Za dużo zapytań');
  static readonly InternalServerError: HttpStatus = new HttpStatus(500, 'Błąd serwera');

  private constructor(
    readonly code: number,
    readonly description: string,
  ) {}

  /** Zwraca stałą dla znanego kodu, a dla pozostałych nowy status z ogólnym opisem. */
  static fromCode(code: number): HttpStatus {
    const known: HttpStatus[] = Object.values(HttpStatus);
    return known.find((status) => status.code === code) ?? new HttpStatus(code, 'Nieznany status');
  }
}
