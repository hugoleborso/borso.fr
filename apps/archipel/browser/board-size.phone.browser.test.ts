import {
  describeDraftOn,
  describeLogLineOn,
  describeStripOn,
  describeWidestLogLineOn,
} from './board-parts.test-utils';
import { describeBoardOn } from './board-size.test-utils';

const VIEWPORT = { width: 375, height: 667 };

// @FollowsBlueprint test-exhaustive-domain
describeBoardOn(VIEWPORT);
describeDraftOn(VIEWPORT);
describeLogLineOn(VIEWPORT);
describeWidestLogLineOn(VIEWPORT);
describeStripOn(VIEWPORT);
