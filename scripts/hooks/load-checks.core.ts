// @FollowsBlueprint utils-pure-module
export async function loadChecksOrRerun<Checks>(
  importChecks: () => Promise<Checks>,
  installAndRerun: (() => never) | null,
): Promise<Checks> {
  try {
    return await importChecks();
  } catch (error) {
    const isMissingPackage =
      error instanceof Error && 'code' in error && error.code === 'ERR_MODULE_NOT_FOUND';
    if (installAndRerun === null || !isMissingPackage) throw error;
    return installAndRerun();
  }
}
