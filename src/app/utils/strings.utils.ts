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
