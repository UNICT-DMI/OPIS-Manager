import { Docente } from '@interfaces/docente.interface';

const MIN_FUZZY_TOKEN_LENGTH = 4;

export const MatchScore = {
  None: 0,
  Typo: 1,
  WithoutSpaces: 2,
  Prefix: 3,
  Exact: 4,
} as const;
export type MatchScore = (typeof MatchScore)[keyof typeof MatchScore];

/** Same rules as the backend key: no accents, apostrophes, dashes, dots or extra spaces. */
export function normalizeName(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['`’.-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokensOf(value: string): string[] {
  const normalized = normalizeName(value);
  return normalized ? normalized.split(' ') : [];
}

/**
 * True when a and b differ by at most one edit: one letter added, removed or changed,
 * or two adjacent letters swapped ("dairo" for "dario"). Linear, as it runs for every
 * name on each keystroke.
 */
export function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;

  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;

  if (a.length > b.length) return a.slice(i + 1) === b.slice(i);
  if (a.length < b.length) return a.slice(i) === b.slice(i + 1);
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
  );
}

/** Every query token must match a different name token, in any order. */
function allTokensMatch(
  query: string[],
  name: string[],
  matches: (queryToken: string, nameToken: string) => boolean,
): boolean {
  const available = [...name];
  // longest first, so a short token can't take the name token a longer one needs
  for (const token of [...query].sort((a, b) => b.length - a.length)) {
    const index = available.findIndex((candidate) => matches(token, candidate));
    if (index === -1) return false;
    available.splice(index, 1);
  }
  return true;
}

function isTypoOf(queryToken: string, nameToken: string): boolean {
  if (nameToken.startsWith(queryToken)) return true;
  if (queryToken.length < MIN_FUZZY_TOKEN_LENGTH) return false;
  // also compare with the name's prefixes around the query length, so a half-typed word
  // with a typo still matches ("alegr" for "allegra")
  const length = queryToken.length;
  return [nameToken, ...[length - 1, length, length + 1].map((l) => nameToken.slice(0, l))].some(
    (candidate) => withinOneEdit(queryToken, candidate),
  );
}

function matchName(name: string[], query: string[]): MatchScore {
  if (allTokensMatch(query, name, (q, n) => q === n)) return MatchScore.Exact;
  if (allTokensMatch(query, name, (q, n) => n.startsWith(q))) return MatchScore.Prefix;

  const compactQuery = query.join('');
  if ([name.join(''), [...name].reverse().join('')].some((n) => n.startsWith(compactQuery)))
    return MatchScore.WithoutSpaces;

  if (allTokensMatch(query, name, isTypoOf)) return MatchScore.Typo;
  return MatchScore.None;
}

/** A teacher with the tokens of its name and spellings, normalized once for fast searching. */
export interface SearchableDocente {
  docente: Docente;
  names: string[][];
}

export function toSearchable(docenti: Docente[]): SearchableDocente[] {
  return docenti.map((docente) => ({
    docente,
    names: [docente.nome, ...docente.varianti].map(tokensOf),
  }));
}

function scoreOf(names: string[][], queryTokens: string[]): MatchScore {
  return Math.max(...names.map((name) => matchName(name, queryTokens))) as MatchScore;
}

/**
 * How well the query matches the teacher's name or any of its spellings:
 * words in any order, partial words, no spaces ("darioallegra") or one typo per word.
 */
export function matchDocente(docente: Docente, query: string): MatchScore {
  const queryTokens = tokensOf(query);
  if (!queryTokens.length) return MatchScore.None;
  return scoreOf(toSearchable([docente])[0].names, queryTokens);
}

/** Matching teachers, best match first, then by name. Returns all teachers for an empty query. */
export function searchDocenti(docenti: SearchableDocente[], query: string): Docente[] {
  const queryTokens = tokensOf(query);
  if (!queryTokens.length) return docenti.map(({ docente }) => docente);

  return docenti
    .map(({ docente, names }) => ({ docente, score: scoreOf(names, queryTokens) }))
    .filter(({ score }) => score > MatchScore.None)
    .sort((a, b) => b.score - a.score || a.docente.nome.localeCompare(b.docente.nome))
    .map(({ docente }) => docente);
}
