import { describe, it, expect } from 'vitest';
import { typedKeys } from './object-helpers.utils';
import { departmentSlug, matchesTeachingSearch, normalizeSearchText, slug } from './strings.utils';

describe('typedKeys', () => {
  it('should return keys of an object', () =>
    expect(typedKeys({ a: 1, b: 2 })).toEqual(['a', 'b']));
  it('should return empty array for empty object', () => expect(typedKeys({})).toEqual([]));
  it('should preserve key types', () => expect(typedKeys({ foo: 1, bar: 2 })).toContain('foo'));
});

describe('slug', () => {
  it('should lowercase the string', () => expect(slug('Hello')).toBe('hello'));
  it('should replace spaces with underscores', () =>
    expect(slug('hello world')).toBe('hello_world'));
  it('should handle multiple spaces', () => expect(slug('hello   world')).toBe('hello_world'));
  it('should handle already slugified string', () =>
    expect(slug('hello_world')).toBe('hello_world'));
});

describe('departmentSlug', () => {
  it('should lowercase and join words with underscores', () =>
    expect(departmentSlug('MATEMATICA E INFORMATICA')).toBe('matematica_e_informatica'));
  it('should collapse punctuation and accented letters into one underscore', () =>
    expect(departmentSlug('CHIRURGIA GENERALE E SPECIALITÀ MEDICO-CHIRURGICHE')).toBe(
      'chirurgia_generale_e_specialit_medico_chirurgiche',
    ));
  it('should keep a trailing underscore after quotes', () =>
    expect(departmentSlug('FISICA ED ASTRONOMIA "Ettore Majorana"')).toBe(
      'fisica_ed_astronomia_ettore_majorana_',
    ));
});

describe('normalizeSearchText', () => {
  it('should lowercase and trim', () => expect(normalizeSearchText('  Hello ')).toBe('hello'));
  it('should strip accents', () => expect(normalizeSearchText('Mongiovì')).toBe('mongiovi'));
  it('should strip apostrophes', () =>
    expect(normalizeSearchText("D'ASERO MONGIOVI'")).toBe('dasero mongiovi'));
  it('should collapse whitespace', () => expect(normalizeSearchText('a   b')).toBe('a b'));
  it('should return empty string for null or undefined', () => {
    expect(normalizeSearchText(null)).toBe('');
    expect(normalizeSearchText(undefined)).toBe('');
  });
});

describe('matchesTeachingSearch', () => {
  const teaching = {
    nome: 'PROGRAMMAZIONE II E LABORATORIO',
    nome_modulo: 'LABORATORIO',
    docente: "MONGIOVI' MISAEL",
  };

  it('should match everything on an empty query', () =>
    expect(matchesTeachingSearch(teaching, '   ')).toBe(true));
  it('should match the course name', () =>
    expect(matchesTeachingSearch(teaching, 'programmazione ii')).toBe(true));
  it('should match the module name', () =>
    expect(matchesTeachingSearch({ ...teaching, nome: 'X' }, 'laboratorio')).toBe(true));
  it('should match the teacher name', () =>
    expect(matchesTeachingSearch(teaching, 'misael')).toBe(true));
  it('should match teacher words in any order', () =>
    expect(matchesTeachingSearch(teaching, 'Misael Mongiovi')).toBe(true));
  it('should match an accented query against apostrophe spelling', () =>
    expect(matchesTeachingSearch(teaching, 'mongiovì')).toBe(true));
  it('should require every word to match', () =>
    expect(matchesTeachingSearch(teaching, 'misael rossi')).toBe(false));
  it('should handle a missing teacher and module', () => {
    const bare = { nome: 'FISICA', nome_modulo: null, docente: null } as unknown as typeof teaching;
    expect(matchesTeachingSearch(bare, 'fisica')).toBe(true);
    expect(matchesTeachingSearch(bare, 'rossi')).toBe(false);
  });
});
