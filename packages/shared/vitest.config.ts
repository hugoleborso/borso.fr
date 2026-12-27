import { mergeConfig } from 'vitest/config';
import { coverageGate } from '../../scripts/vitest-coverage-gate';
import mutationConfig from './vitest.mutation.config';

// @FollowsBlueprint workspace-test-config
export default mergeConfig(mutationConfig, { test: { coverage: coverageGate() } });
