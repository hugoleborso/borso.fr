import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const RUNTIME_IMPORT = /^(?:import|export)\s+(?!type\b)(?:[^'";]*?\sfrom\s+)?'([^']+)'/gmu;
const RELATIVE_OR_BUILTIN = /^(?:\.{1,2}\/|node:)/u;

function listRuntimeImports(source: string): string[] {
  return [...source.matchAll(RUNTIME_IMPORT)].flatMap((match) => match.slice(1, 2));
}

function isPackageImport(specifier: string): boolean {
  return !RELATIVE_OR_BUILTIN.test(specifier);
}

function listPackagesReachedFrom(entry: string): string[] {
  const seen = new Set<string>();
  const packages: string[] = [];
  const pending = [entry];
  for (let file = pending.pop(); file !== undefined; file = pending.pop()) {
    if (seen.has(file)) continue;
    seen.add(file);
    for (const specifier of listRuntimeImports(readFileSync(file, 'utf8'))) {
      if (isPackageImport(specifier)) packages.push(`${file}: ${specifier}`);
      else if (!specifier.startsWith('node:')) pending.push(resolve(dirname(file), specifier));
    }
  }
  return packages;
}

// @FollowsBlueprint test-pure-unit
describe('listRuntimeImports', () => {
  it('reads one-line, multi-line, side-effect and re-export specifiers', () => {
    const source = [
      "import { a } from './a.ts';",
      'import {',
      '  b,',
      "} from 'b-package';",
      "import 'side-effect';",
      "export { c } from './c.ts';",
      "import d from 'node:fs';",
    ].join('\n');
    expect(listRuntimeImports(source)).toEqual([
      './a.ts',
      'b-package',
      'side-effect',
      './c.ts',
      'node:fs',
    ]);
  });

  it('skips a type-only import and a dynamic import', () => {
    const source = [
      "import type { A } from 'types-only';",
      "const lazy = await import('./later.ts');",
    ].join('\n');
    expect(listRuntimeImports(source)).toEqual([]);
  });
});

describe('isPackageImport', () => {
  it('is true for a package name and false for a relative path or a node builtin', () => {
    expect(isPackageImport('oxc-parser')).toBe(true);
    expect(isPackageImport('./check.core.ts')).toBe(false);
    expect(isPackageImport('../check.core.ts')).toBe(false);
    expect(isPackageImport('node:fs')).toBe(false);
  });
});

describe('the SessionStart hook', () => {
  it('loads no package, because it is the hook that installs node_modules', () => {
    expect(listPackagesReachedFrom(resolve(import.meta.dirname, 'hook.ts'))).toEqual([]);
  });

  it('would see a package that a check reached through relative imports loads', () => {
    expect(listPackagesReachedFrom(resolve(import.meta.dirname, 'hook-events.ts'))).toContainEqual(
      expect.stringMatching(/comment-only-change\.core\.ts: oxc-parser$/u),
    );
  });
});
