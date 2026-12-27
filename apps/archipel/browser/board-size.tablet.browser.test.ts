import { describeDraftOn, describeLogLineOn, describeStripOn } from './board-parts.test-utils';
import { describeBoardOn } from './board-size.test-utils';

const VIEWPORT = { width: 1024, height: 768 };

// @FollowsBlueprint test-exhaustive-domain
describeBoardOn(VIEWPORT);
describeDraftOn(VIEWPORT);
describeLogLineOn(VIEWPORT);
describeStripOn(VIEWPORT);
