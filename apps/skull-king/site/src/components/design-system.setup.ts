import type { DesignSystem } from '@borso/shared/interface/design-system';
import { ScrollList } from './atoms/ScrollList';
import { Sheet } from './atoms/Sheet';

// @FollowsBlueprint design-system-file
export const designSystem: DesignSystem = {
  ScrollList,
  Sheet,
  TextViewer: { absentBecause: 'no screen opens a long text' },
};
