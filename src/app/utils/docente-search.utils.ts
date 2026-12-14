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

export function levenshtein(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
    }
    previous = current;
  }
  return previous[b.length];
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
    (candidate) => levenshtein(queryToken, candidate) <= 1,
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

/**
 * How well the query matches the teacher's name or any of its spellings:
 * words in any order, partial words, no spaces ("darioallegra") or one typo per word.
 */
export function matchDocente(docente: Docente, query: string): MatchScore {
  const queryTokens = tokensOf(query);
  if (!queryTokens.length) return MatchScore.None;

  return Math.max(
    ...[docente.nome, ...docente.varianti].map((name) => matchName(tokensOf(name), queryTokens)),
  ) as MatchScore;
}

/** Matching teachers, best match first, then by name. Returns all teachers for an empty query. */
export function searchDocenti(docenti: Docente[], query: string): Docente[] {
  if (!normalizeName(query)) return docenti;

  return docenti
    .map((docente) => ({ docente, score: matchDocente(docente, query) }))
    .filter(({ score }) => score > MatchScore.None)
    .sort((a, b) => b.score - a.score || a.docente.nome.localeCompare(b.docente.nome))
    .map(({ docente }) => docente);
}
