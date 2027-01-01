import { posix } from 'node:path';

export interface SourceText {
  readonly path: string;
  readonly text: string;
}

export interface AppSourceText extends SourceText {
  readonly app: string;
}

export interface SharedPackage {
  readonly specifierByPath: ReadonlyMap<string, string>;
  readonly sources: readonly SourceText[];
}

const TEST_PATH = /\.test\.tsx?$/u;
const EXTENSION = /\.[jt]sx?$/u;
const RELATIVE_IMPORT = /(?<=\b(?:from|import)\s*\(?\s*['"])\.[^'"]+(?=['"])/gu;

function dropExtension(path: string): string {
  return path.replace(EXTENSION, '');
}

export type ExportTarget = string | { readonly site: null; readonly default: string };

export function selectExportedFile(target: ExportTarget): string {
  return typeof target === 'string' ? target : target.default;
}

export function mapSpecifiers(
  name: string,
  exported: Readonly<Record<string, ExportTarget>>,
): ReadonlyMap<string, string> {
  return new Map(
    Object.entries(exported).map(([subpath, target]) => [
      posix.normalize(selectExportedFile(target)),
      posix.join(name, subpath),
    ]),
  );
}

function isImporterOf({ path, text }: SourceText, changed: string): boolean {
  const folder = posix.dirname(path);
  return [...text.matchAll(RELATIVE_IMPORT)].some(
    ([imported]) => dropExtension(posix.join(folder, imported)) === dropExtension(changed),
  );
}

function listReached(changed: string, sources: readonly SourceText[]): readonly string[] {
  const reached = new Set([changed]);
  for (const path of reached)
    for (const source of sources) if (isImporterOf(source, path)) reached.add(source.path);
  return [...reached];
}

function isNamedIn(text: string, specifier: string): boolean {
  return text.includes(`${specifier}'`) || text.includes(`${specifier}"`);
}

// @FollowsBlueprint core-decision
export function selectAppsReachedBy(
  changedPaths: readonly string[],
  shared: SharedPackage,
  appSources: readonly AppSourceText[],
): readonly string[] {
  const everyApp = [...new Set(appSources.map(({ app }) => app))].toSorted();
  const specifiers = new Set<string>();
  for (const changed of changedPaths.filter((path) => !TEST_PATH.test(path))) {
    const exported = listReached(changed, shared.sources).flatMap(
      (path) => shared.specifierByPath.get(path) ?? [],
    );
    if (exported.length === 0) return everyApp;
    for (const specifier of exported) specifiers.add(specifier);
  }
  return everyApp.filter((name) =>
    appSources.some(
      ({ app, text }) =>
        app === name && [...specifiers].some((specifier) => isNamedIn(text, specifier)),
    ),
  );
}
