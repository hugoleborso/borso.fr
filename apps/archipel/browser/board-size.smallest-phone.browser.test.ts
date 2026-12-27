import {
  describeDraftOn,
  describeLogLineOn,
  describeStripOn,
  describeWidestLogLineOn,
} from './board-parts.test-utils';

const VIEWPORT = { width: 320, height: 568 };

// @FollowsBlueprint test-exhaustive-domain
describeDraftOn(VIEWPORT);
describeLogLineOn(VIEWPORT);
describeWidestLogLineOn(VIEWPORT);
describeStripOn(VIEWPORT);
