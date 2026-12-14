import { describe, it, expect } from 'vitest';
import { typedKeys } from './object-helpers.utils';
import { departmentSlug, slug } from './strings.utils';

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
