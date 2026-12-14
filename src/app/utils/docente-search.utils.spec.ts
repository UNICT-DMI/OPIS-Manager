import { describe, expect, it } from 'vitest';
import { exampleDocenti } from '@mocks/docente-mock';
import {
  withinOneEdit,
  matchDocente,
  MatchScore,
  normalizeName,
  searchDocenti,
  toSearchable,
} from './docente-search.utils';

const allegra = exampleDocenti[0];
const index = toSearchable(exampleDocenti);

describe('docente search utils', () => {
  it('[NORMALIZE]: removes case, accents, apostrophes and extra spaces', () => {
    expect(normalizeName("  D'AMICO   Fabiò ")).toBe('damico fabio');
  });

  it.each([
    ['allegra', 'allegra', true],
    ['alegra', 'allegra', true],
    ['allegrra', 'allegra', true],
    ['dario', 'mario', true],
    ['dairo', 'dario', true],
    ['daroi', 'dario', true],
    ['drio', 'dario', true],
    ['dira', 'dario', false],
    ['mrio', 'dario', false],
    ['', 'abc', false],
  ])('[ONE_EDIT]: "%s" vs "%s" is %s', (a, b, expected) => {
    expect(withinOneEdit(a, b)).toBe(expected);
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
    ['dairo allegra', MatchScore.Typo],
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
    expect(searchDocenti(index, ' ')).toEqual(exampleDocenti);
  });

  it('[SEARCH]: sorts by score, then by name', () => {
    const results = searchDocenti(index, 'allegra stefania');
    expect(results.map((d) => d.id)).toEqual(['allegra-stefania']);

    const byName = searchDocenti(index, 'allegra');
    expect(byName.map((d) => d.id)).toEqual(['allegra-dario', 'allegra-stefania']);

    const byScore = searchDocenti(index, 'stefa');
    expect(byScore.map((d) => d.id)).toEqual(['allegra-stefania']);
  });

  it('[SEARCH]: matches names written with apostrophes', () => {
    expect(searchDocenti(index, 'damico').map((d) => d.id)).toEqual(['damico-fabio']);
  });
});
