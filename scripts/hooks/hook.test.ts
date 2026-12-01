import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const HOOK_ENTRY = resolve(import.meta.dirname, 'hook.ts');
const STATIC_IMPORT = /^import\s+(?!type\b)[^;]*?from\s+'([^']+)'/gms;

function staticImportsOf(file: string): readonly string[] {
  const source = readFileSync(file, 'utf8');
  return [...source.matchAll(STATIC_IMPORT)].map((match) => match[1] ?? '');
}

function packagesLoadedBefore(entry: string): readonly string[] {
  const seen = new Set<string>();
  const packages: string[] = [];
  const visit = (file: string): void => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const specifier of staticImportsOf(file)) {
      if (specifier.startsWith('.')) visit(resolve(dirname(file), specifier));
      else if (!specifier.startsWith('node:')) packages.push(specifier);
    }
  };
  visit(entry);
  return packages;
}

describe('hook.ts', () => {
  it('loads no package before it can install the dependencies of a fresh clone', () => {
    expect(packagesLoadedBefore(HOOK_ENTRY)).toEqual([]);
  });

  it('would see a package that a statically imported check loads', () => {
    const checks = resolve(import.meta.dirname, 'hook-events.ts');
    expect(packagesLoadedBefore(checks)).toContain('oxc-parser');
  });
});
