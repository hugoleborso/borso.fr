import { describeDraftOn, describeLogLineOn, describeStripOn } from './board-parts.test-utils';
import { describeBoardOn } from './board-size.test-utils';

const VIEWPORT = { width: 1440, height: 900 };

// @FollowsBlueprint test-exhaustive-domain
describeBoardOn(VIEWPORT);
describeDraftOn(VIEWPORT);
describeLogLineOn(VIEWPORT);
describeStripOn(VIEWPORT);
