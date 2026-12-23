import { readTalosSecret } from '../helpers/secrets/secrets.setup';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

const REPOSITORY_VARIABLE = 'GITHUB_REPO';
const DEFAULT_REPOSITORY = 'hugoleborso/talos';

export interface ClaudeCodeTarget {
  readonly repository: string;
  readonly environments: {
    readonly talos: string | null;
    readonly build: string | null;
  };
}

// @FollowsBlueprint service-read-model
export async function readClaudeCodeTarget(): Promise<ClaudeCodeTarget> {
  const [talos, build] = await Promise.all([
    readTalosSecret('claude-environment-talos'),
    readTalosSecret('claude-environment-build'),
  ]);
  addWideEventFields({
    'messages.has_talos_environment': talos !== undefined,
    'messages.has_build_environment': build !== undefined,
  });
  return {
    repository: process.env[REPOSITORY_VARIABLE] ?? DEFAULT_REPOSITORY,
    environments: { talos: talos ?? null, build: build ?? null },
  };
}
