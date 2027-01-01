const TEST_FILE = /(.*)\.test\.tsx?$/u;

type KnownFiles = Pick<ReadonlySet<string>, 'has'>;

// @FollowsBlueprint core-decision
export function listSourcesOf(file: string, files: KnownFiles): readonly string[] {
  const tested = TEST_FILE.exec(file)?.[1];
  if (tested === undefined) return [];
  const splitFrom = tested.split('.').toSpliced(-2, 1).join('.');
  return (
    [tested, splitFrom]
      .map((name) => [`${name}.ts`, `${name}.tsx`].filter((path) => files.has(path)))
      .find((sources) => sources.length > 0) ?? []
  );
}

// @FollowsBlueprint core-decision
export function listTestsOf(
  sources: readonly string[],
  files: ReadonlySet<string>,
): readonly string[] {
  return [...files].filter((file) =>
    listSourcesOf(file, files).some((source) => sources.includes(source)),
  );
}

// @FollowsBlueprint core-decision
export function listPathsToGrade(
  changed: readonly string[],
  scopes: readonly string[],
  files: KnownFiles,
): readonly string[] {
  const isInScope = (path: string): boolean =>
    scopes.length === 0 || scopes.some((scope) => path === scope || path.startsWith(`${scope}/`));
  return changed
    .map((file) => [file, ...listSourcesOf(file, files)])
    .filter((paths) => paths.some(isInScope))
    .flat();
}
