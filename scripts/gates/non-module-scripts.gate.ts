import { listTagMentions } from './html-tags.utils.ts';
import { declareUnreadable, defineGate, HOLDS, NOT_JUDGED, refuseAs } from './runner.core.ts';

export const gate = defineGate({
  judgedOn: 'tree',
  scope: /^. apps\/.*\.html?$/u,
  subjects: ({ list, read }) =>
    list(/^apps\/.+\.html?$/u).flatMap((page) =>
      listTagMentions(read(page), 'script').map(({ line, attributes }) => ({
        at: `${page}:${line}`,
        attributes,
      })),
    ),
  judge: ({ attributes }) => {
    if (attributes === null) return declareUnreadable('a script tag no HTML parser finds here');
    if (!attributes.has('src')) return NOT_JUDGED;
    if (attributes.get('type')?.toLowerCase() === 'module') return HOLDS;
    return refuseAs(`the script ${attributes.get('src')} lacks type="module"`);
  },
  advice:
    'Vite does not bundle a script without type="module", so production answers 404 on it. Add type="module" to the tag. See docs/dantotsus/vite-non-module-script-tags-arent-bundled.md.',
});
