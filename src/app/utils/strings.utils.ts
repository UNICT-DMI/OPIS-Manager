import { Teaching } from '@interfaces/teaching.interface';

export function slug(value: string): string {
  return value.toLowerCase().replace(/\s+/g, '_');
}

/**
 * URL segment of a department page (`department/:depsName`). Shared links depend on it,
 * so changing the rule breaks every link already in circulation.
 */
export function departmentSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-zA-Z0-9]+/g, '_');
}

/**
 * Lowercases and strips accents and apostrophes, so that "Mongiovì" matches the
 * "MONGIOVI'" spelling the OPIS data uses for accented names.
 */
export function normalizeSearchText(value: string | null | undefined): string {
  return (value ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/['’`]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * True when every word of the query appears in the teaching's name, module name or
 * teacher, in any order ("mario rossi" matches the "ROSSI MARIO" stored in the data).
 */
export function matchesTeachingSearch(
  teaching: Pick<Teaching, 'nome' | 'nome_modulo' | 'docente'>,
  query: string,
): boolean {
  const words = normalizeSearchText(query).split(' ').filter(Boolean);
  if (!words.length) return true;

  const haystack = normalizeSearchText(
    `${teaching.nome ?? ''} ${teaching.nome_modulo ?? ''} ${teaching.docente ?? ''}`,
  );
  return words.every((word) => haystack.includes(word));
}
