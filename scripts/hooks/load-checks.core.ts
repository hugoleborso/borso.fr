// @FollowsBlueprint utils-pure-module
export interface CheckLoading<Checks> {
  readonly importChecks: () => Promise<Checks>;
  readonly isRerun: boolean;
  readonly install: () => void;
  readonly rerun: () => number;
  readonly exit: (status: number) => never;
}

function isMissingPackage(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ERR_MODULE_NOT_FOUND';
}

export async function loadChecksOrRerun<Checks>(loading: CheckLoading<Checks>): Promise<Checks> {
  try {
    return await loading.importChecks();
  } catch (error) {
    if (loading.isRerun || !isMissingPackage(error)) throw error;
    loading.install();
    return loading.exit(loading.rerun());
  }
}
