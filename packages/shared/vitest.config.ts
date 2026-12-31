import { coverageGate } from '../../scripts/vitest-coverage-gate';
import { defineTestConfig } from './build/closed-network.config';
import mutationConfig from './vitest.mutation.config';

// @FollowsBlueprint workspace-test-config
export default defineTestConfig({ test: { ...mutationConfig.test, coverage: coverageGate() } });
