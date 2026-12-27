export interface FileTime {
  readonly path: string;
  readonly milliseconds: number;
}

export interface FileShare extends FileTime {
  readonly share: number;
}

export const LARGEST_SHARE = 0.2;
export const SHORTEST_LONG_FILE_MS = 30_000;

// @FollowsBlueprint core-decision
export function selectOversizedFiles(files: readonly FileTime[], shards: number): FileShare[] {
  const total = shards * files.reduce((sum, { milliseconds }) => sum + milliseconds, 0);
  return files
    .map((file) => ({ ...file, share: file.milliseconds / total }))
    .filter(
      ({ milliseconds, share }) => milliseconds > SHORTEST_LONG_FILE_MS && share > LARGEST_SHARE,
    );
}

export function describeOversizedFile({ path, milliseconds, share }: FileShare): string {
  return (
    `${path} takes ${Math.round(milliseconds / 1000)} s, ${Math.round(share * 100)} % of the ` +
    'suite, so the other workers wait for it. Find what it waits for or repeats, then split it.'
  );
}
