import { countLineAt } from './lines.utils.ts';
import { declareUnreadable, defineGate, judgeFindings } from './runner.core.ts';

const STYLE = {
  opening: '/*',
  comment: /\/\*([\s\S]*?)\*\//gu,
  kept: /@(?:end-)?third-party-dom/u,
};
const MARKUP = { opening: '<!--', comment: /<!--([\s\S]*?)-->/gu, kept: /^\[if /u };

export const gate = defineGate({
  judgedOn: 'tree',
  scope: /\.(?:css|html|svg)$/u,
  subjects: ({ list }) =>
    list(/\.(?:css|html|svg)$/u)
      .filter((path) => !path.startsWith('docs/features/'))
      .map((at) => ({ at })),
  judge: ({ at }, { read }) => {
    const text = read(at);
    const { opening, comment, kept } = at.endsWith('.css') ? STYLE : MARKUP;
    if (text.replace(comment, '').includes(opening)) {
      return declareUnreadable(`a comment opens with ${opening} and never closes`);
    }
    return judgeFindings(
      [...text.matchAll(comment)]
        .filter(([, body = '']) => !kept.test(body))
        .map(({ index }) => ({ why: 'carries a comment', line: countLineAt(text, index) })),
    );
  },
  advice:
    'Replace each comment with a clearer name, a named custom property, or a document under docs/. See docs/standards/00-principles.md.',
});
