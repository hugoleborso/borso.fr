import type { DesignSystem } from '@borso/shared/interface/design-system';
import { ScrollList } from './atoms/ScrollList';
import { Sheet } from './molecules/Sheet';
import { TextViewerSheet } from './molecules/TextViewerSheet';

/**
 * @Blueprint design-system-file
 * @BlueprintName Design System File
 * @BlueprintUsage Use for the one file, `site/src/components/design-system.setup.ts`, that names the shared components of an application.
 * @BlueprintDescription Assigns the ScrollList, the TextViewer and the Sheet of the application to the shared `DesignSystem` type, so the compiler refuses one whose props differ, and the shared component test draws them in a real browser with short and very long content. An application with no such component writes `{ absentBecause }` with a reason a reader can check.
 */
export const designSystem: DesignSystem = { ScrollList, Sheet, TextViewer: TextViewerSheet };
