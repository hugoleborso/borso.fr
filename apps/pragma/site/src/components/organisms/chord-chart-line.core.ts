/** @Feature songs */

import { type ChordProSection, SOLO_SECTION_KIND } from '../../lib/chordpro-sections.utils';
import { isCommentDirective } from '../../lib/chordpro-solo.utils';
import { type ChordProLine, type DirectiveLine, isTitleDirective } from '../../lib/chordpro.utils';

export type DrawnChartLine =
  | Exclude<ChordProLine, DirectiveLine>
  | { readonly kind: 'title'; readonly text: string }
  | { readonly kind: 'solo-note'; readonly text: string }
  | { readonly kind: 'note'; readonly text: string };

// @FollowsBlueprint core-view-projection
export function describeChartLine(
  line: ChordProLine,
  sectionKind: ChordProSection['kind'],
): DrawnChartLine {
  if (line.kind !== 'directive') return line;
  if (sectionKind === SOLO_SECTION_KIND && isCommentDirective(line.name)) {
    return { kind: 'solo-note', text: line.value };
  }
  return { kind: isTitleDirective(line.name) ? 'title' : 'note', text: line.value };
}
