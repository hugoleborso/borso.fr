import { describeDraftOn, describeLogLineOn, describeStripOn } from './board-parts.test-utils';
import { describeBoardOn } from './board-size.test-utils';

const VIEWPORT = { width: 375, height: 540 };

// @FollowsBlueprint test-exhaustive-domain
describeBoardOn(VIEWPORT);
describeDraftOn(VIEWPORT);
describeLogLineOn(VIEWPORT);
describeStripOn(VIEWPORT);
