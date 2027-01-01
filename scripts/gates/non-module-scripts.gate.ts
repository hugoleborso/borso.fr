import { listTagMentions } from './html-tags.utils.ts';
import { declareUnreadable, defineGate, HOLDS, NOT_JUDGED, refuseAs } from './runner.core.ts';

const DATA_BLOCK = /^(?:[a-z.+-]+\/(?:[a-z.-]+\+)?json|importmap|speculationrules)$/iu;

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
    if (!attributes.has('src')) {
      return DATA_BLOCK.test(attributes.get('type') ?? '')
        ? NOT_JUDGED
        : refuseAs('a script is written inside the page, where neither tsc nor oxlint reads it');
    }
    if (attributes.get('type')?.toLowerCase() === 'module') return HOLDS;
    return refuseAs(`the script ${attributes.get('src')} lacks type="module"`);
  },
  advice:
    'Vite does not bundle a script without type="module", so production answers 404 on it. Add type="module" to the tag. Move a script written inside a page to a TypeScript file under site/src, and load it with that tag. See docs/dantotsus/vite-non-module-script-tags-arent-bundled.md and docs/dantotsus/the-sort-the-browser-did-not-have.md.',
});
