import { buildClassStringVisitors } from './class-strings.js';

const LARGE_PX = 20;
const PX_PER_REM = 16;
const FIXED_SIZE = /(?:^|[\s:])text-\[(?<size>[\d.]+)(?<unit>px|rem)\]/gu;

function findLargeSize(value) {
  for (const { groups } of value.matchAll(FIXED_SIZE)) {
    const px = Number(groups.size) * (groups.unit === 'rem' ? PX_PER_REM : 1);
    if (px >= LARGE_PX) return { token: `text-[${groups.size}${groups.unit}]`, px: String(px) };
  }
  return null;
}

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Forbid a large text of a fixed size, which leaves a narrow screen.' },
    schema: [],
    messages: {
      fixed:
        '`{{token}}` keeps its size on every screen, so its line leaves a narrow one. Write `type-{{px}}`, ' +
        'the same size as a share of the screen. See docs/standards/08-styling.md.',
    },
  },
  create(context) {
    return buildClassStringVisitors(context, (node, value) => {
      const data = findLargeSize(value);
      if (data !== null) context.report({ node, messageId: 'fixed', data });
    });
  },
};
