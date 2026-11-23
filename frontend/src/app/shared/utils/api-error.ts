import { HttpErrorResponse } from '@angular/common/http';

/** Mensaje para el usuario a partir de un error de la API (formato ProblemDetails). */
export function apiErrorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'No se pudo conectar con el servidor.';
    const detail = err.error?.detail ?? err.error?.title;
    if (typeof detail === 'string') return detail;
  }
  return 'Ocurrió un error inesperado.';
}
