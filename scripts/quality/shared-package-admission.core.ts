import { z } from 'zod';
import { isTestFile, TEST_FILE_PATTERN } from '../test-file.core';

export const SHARED_PACKAGE_NAME = '@borso/shared';
export const MINIMUM_IMPORTING_APPS = 2;

const manifestSchema = z.object({ exports: z.record(z.string(), z.unknown()) });
const IMPORTED_SPECIFIER =
  /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|(?<=\bsetupFiles:\s*\[[^\]]*))['"]([^'"]+)['"]/gu;

export interface AppSource {
  readonly app: string;
  readonly path: string;
  readonly text: string;
}

export interface UnderusedModule {
  readonly specifier: string;
  readonly importingApps: readonly string[];
}

export function readExportedSpecifiers(manifestText: string): readonly string[] {
  const manifest = manifestSchema.parse(JSON.parse(manifestText));
  return Object.keys(manifest.exports).map(
    (subpath) => `${SHARED_PACKAGE_NAME}${subpath.slice(1)}`,
  );
}

export function readImportedSpecifiers(text: string): ReadonlySet<string> {
  return new Set([...text.matchAll(IMPORTED_SPECIFIER)].flatMap((match) => match.slice(1)));
}

export function selectUnderusedModules(
  specifiers: readonly string[],
  sources: readonly AppSource[],
): readonly UnderusedModule[] {
  const importsBySource = sources.map(({ app, path, text }) => ({
    app,
    isTest: TEST_FILE_PATTERN.test(path),
    imported: readImportedSpecifiers(text),
  }));
  return specifiers
    .map((specifier) => ({
      specifier,
      importingApps: [
        ...new Set(
          importsBySource
            .filter(
              ({ isTest, imported }) =>
                imported.has(specifier) && (!isTest || isTestFile(`${specifier}.ts`)),
            )
            .map(({ app }) => app),
        ),
      ],
    }))
    .filter(({ importingApps }) => importingApps.length < MINIMUM_IMPORTING_APPS);
}

export function describeUnderusedModule({ specifier, importingApps }: UnderusedModule): string {
  const importers = importingApps.length === 0 ? 'no app' : `only ${importingApps.join()}`;
  return (
    `${specifier} is imported by ${importers}. A module enters packages/shared once ` +
    `${String(MINIMUM_IMPORTING_APPS)} apps import it, and only a .test-utils module counts their test files; move it back into ` +
    'the app that uses it, or remove it.'
  );
}
