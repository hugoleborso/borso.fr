// @FollowsBlueprint utils-pure-module
export interface TrackedFile {
  readonly path: string;
  readonly contentId: string;
}

export interface RepeatedModule {
  readonly path: string;
  readonly heldBy: readonly string[];
}

const INDEX_LINE = /\d+ ([\da-f]+) \d+\t([^\0]+\.(?:ts|tsx|js|jsx))(?=\0|$)/gu;
const FILE_IN_A_FOLDER_OF_AN_APP = /^apps\/[^/]+\/[^/]+\//u;
const DECLARES_BEHAVIOUR = /\bfunction\b|\bclass\b|=>/u;
const DECLARES_DATA = /^export const /mu;
const IMPORTS_ITS_APPLICATION = /(?:^import|\bfrom) ['"](?:\.|@(?:api|domain|site)?\/)/mu;

export function readTrackedFiles(index: string): readonly TrackedFile[] {
  return [...index.matchAll(INDEX_LINE)].map(([, contentId, path]) => ({
    path: String(path),
    contentId: String(contentId),
  }));
}

function canBeShared(text: string): boolean {
  if (DECLARES_BEHAVIOUR.test(text)) return true;
  return DECLARES_DATA.test(text) && !IMPORTS_ITS_APPLICATION.test(text);
}

function readApplication(path: string): string {
  return path.split('/').slice(0, 2).join('/');
}

function readOwner(path: string): string {
  return path.split('/').slice(0, 3).join();
}

export function listRepeatedModules(
  checkedPaths: readonly string[],
  tracked: readonly TrackedFile[],
  readText: (path: string) => string,
): readonly RepeatedModule[] {
  const checked = new Set(checkedPaths.filter((path) => FILE_IN_A_FOLDER_OF_AN_APP.test(path)));
  const pathsByContent = Map.groupBy(tracked, ({ contentId }) => contentId);
  return [...pathsByContent.values()]
    .flatMap((holders) =>
      holders
        .filter(({ path }) => checked.has(path))
        .map(({ path }) => ({
          path,
          heldBy: holders
            .map((holder) => holder.path)
            .filter((holder) => readOwner(holder) !== readOwner(path)),
        })),
    )
    .filter(({ path, heldBy }) => heldBy.length > 0 && canBeShared(readText(path)));
}

export function describeRepeatedModule({ path, heldBy }: RepeatedModule): string {
  const application = readApplication(path);
  if (heldBy.every((holder) => readApplication(holder) === application)) {
    return `${path} is identical to ${heldBy.join(', ')}. Move it to ${application}/domain, and import it from there on both sides.`;
  }
  const received = heldBy.some((holder) => holder.startsWith('packages/shared/'))
    ? 'Delete it and import the one of packages/shared.'
    : 'Move it to packages/shared, export it there, and import it from each application. What belongs to one application, such as its name, is passed as an argument.';
  return `${path} is identical to ${heldBy.join(', ')}. ${received}`;
}
