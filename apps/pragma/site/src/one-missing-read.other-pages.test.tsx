// @vitest-environment jsdom
import {
  describePagesWithOneReadMissing,
  isPageOfSessions,
} from './one-missing-read-walk.test-utils';

// @FollowsBlueprint test-component-render
describePagesWithOneReadMissing((address) => !isPageOfSessions(address));
