import { listTagMentions } from './html-tags.utils.ts';
import { declareUnreadable, defineGate, HOLDS, refuseAs } from './runner.core.ts';

const REQUIRED = 'interactive-widget=resizes-content';

export const gate = defineGate({
  judgedOn: 'tree',
  scope: /^. apps\/.*\.html?$/u,
  subjects: ({ list }) => list(/^apps\/.+\.html?$/u).map((at) => ({ at })),
  judge: ({ at }, { read }) => {
    const metas = listTagMentions(read(at), 'meta').map(({ attributes }) => attributes);
    if (metas.includes(null)) return declareUnreadable('a meta tag no HTML parser finds here');
    const isFollowing = metas.some(
      (meta) =>
        meta?.get('name')?.toLowerCase() === 'viewport' && meta.get('content')?.includes(REQUIRED),
    );
    return isFollowing ? HOLDS : refuseAs(`the viewport meta lacks ${REQUIRED}`);
  },
  advice:
    'Append it to the content, so the keyboard shrinks what fixed, % and dvh measure. See docs/dantotsus/the-keyboard-shrank-a-screen-css-could-not-see.md.',
});
