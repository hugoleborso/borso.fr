import {
  describeDraftOn,
  describeStripOn,
  describeWidestLogLineOn,
} from './board-parts.test-utils';

const VIEWPORT = { width: 667, height: 375 };

// @FollowsBlueprint test-exhaustive-domain
describeDraftOn(VIEWPORT);
describeWidestLogLineOn(VIEWPORT);
describeStripOn(VIEWPORT);
