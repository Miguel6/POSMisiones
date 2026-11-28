/**
 * Adapters: la única capa que conoce la forma exacta de la API.
 *
 *   API (JSON) ──► DTO ──Adapter.adapt()──► Modelo del frontend ──► servicios y pantallas
 *   API (JSON) ◄── DTO ◄─RequestAdapter.toRequest()── Modelo del frontend
 *
 * - Un **DTO** describe lo que manda o recibe la API, tal cual (nombres, unidades, campos opcionales).
 * - Un **modelo** es lo que usa el frontend (centavos, valores por defecto, tipos cerrados).
 * - Si la API cambia un nombre, una unidad o deja de mandar un campo, se toca el DTO y su adapter;
 *   el resto del frontend no se entera.
 *
 * Regla: ningún servicio hace `http.get<Modelo>()`. Siempre `http.get<Dto>()` + adapter.
 */

/** Convierte lo que manda la API (DTO) en un modelo del frontend. */
export interface Adapter<TDto, TModel> {
  adapt(dto: TDto): TModel;
}

/** Convierte un modelo del frontend en lo que espera la API. */
export interface RequestAdapter<TModel, TDto> {
  toRequest(model: TModel): TDto;
}

/** Adapta una lista. Si la API manda `null` o nada, devuelve `[]`. */
export function adaptList<TDto, TModel>(
  adapter: Adapter<TDto, TModel>,
  list: readonly TDto[] | null | undefined,
): TModel[] {
  return (list ?? []).map((dto) => adapter.adapt(dto));
}

/** Valor de un conjunto cerrado; si la API manda otra cosa, usa el de respaldo. */
export function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}
