import { describe, expect, it } from 'vitest';
import { exampleDocenti } from '@mocks/docente-mock';
import {
  levenshtein,
  matchDocente,
  MatchScore,
  normalizeName,
  searchDocenti,
} from './docente-search.utils';

const allegra = exampleDocenti[0];

describe('docente search utils', () => {
  it('[NORMALIZE]: removes case, accents, apostrophes and extra spaces', () => {
    expect(normalizeName("  D'AMICO   Fabiò ")).toBe('damico fabio');
  });

  it('[LEVENSHTEIN]: counts single edits', () => {
    expect(levenshtein('allegra', 'allegra')).toBe(0);
    expect(levenshtein('alegra', 'allegra')).toBe(1);
    expect(levenshtein('dario', 'mario')).toBe(1);
    expect(levenshtein('', 'abc')).toBe(3);
  });

  it.each([
    ['allegra dario', MatchScore.Exact],
    ['DARIO ALLEGRA', MatchScore.Exact],
    ['allegra', MatchScore.Exact],
    ['dar alle', MatchScore.Prefix],
    ['darioallegra', MatchScore.WithoutSpaces],
    ['allegradario', MatchScore.WithoutSpaces],
    ['alegra', MatchScore.Typo],
    ['dario alegr', MatchScore.Typo],
    ['rossi', MatchScore.None],
    ['al ale', MatchScore.None],
    ['   ', MatchScore.None],
  ])('[MATCH]: "%s" gives score %s', (query, expected) => {
    expect(matchDocente(allegra, query)).toBe(expected);
  });

  it('[MATCH]: short words need an exact prefix', () => {
    expect(matchDocente(allegra, 'daro')).toBe(MatchScore.Typo);
    expect(matchDocente(allegra, 'dro')).toBe(MatchScore.None);
  });

  it('[SEARCH]: returns all teachers for an empty query', () => {
    expect(searchDocenti(exampleDocenti, ' ')).toEqual(exampleDocenti);
  });

  it('[SEARCH]: sorts by score, then by name', () => {
    const results = searchDocenti(exampleDocenti, 'allegra stefania');
    expect(results.map((d) => d.id)).toEqual(['allegra-stefania']);

    const byName = searchDocenti(exampleDocenti, 'allegra');
    expect(byName.map((d) => d.id)).toEqual(['allegra-dario', 'allegra-stefania']);

    const byScore = searchDocenti(exampleDocenti, 'stefa');
    expect(byScore.map((d) => d.id)).toEqual(['allegra-stefania']);
  });

  it('[SEARCH]: matches names written with apostrophes', () => {
    expect(searchDocenti(exampleDocenti, 'damico').map((d) => d.id)).toEqual(['damico-fabio']);
  });
});
