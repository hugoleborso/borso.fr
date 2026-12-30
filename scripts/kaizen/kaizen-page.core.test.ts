import { describe, expect, it } from 'vitest';
import {
  describeRefusal,
  type Kaizen,
  type KaizenSources,
  kaizenSchema,
  renderKaizenPage,
} from './kaizen-page.core.ts';

const SHELL = `<html><head><title>TITLE</title><style>.tab {}</style></head><body>
<h1>SUBJECT</h1><span>STATE</span><main><section class="tab">CONCLUSION</section></main>
<script>first</script><script>hashchange</script></body></html>`;
const PAGE = { subject: 'Kaizen <1>', state: 'à relire' };
const FILE = Array.from({ length: 40 }, (_, index) =>
  index === 19 ? '  ' : `${' '.repeat(4 + (index % 2))}line${String(index + 1)}`,
).join('\n');
const DIFF = [
  'diff --git a/x.ts b/x.ts',
  'index 1..2 100644',
  '--- a/x.ts',
  '+++ b/x.ts',
  '@@ -1 +1 @@ function draw()',
  '-old',
  '+new',
  ' same',
  '',
].join('\n');

const sources: KaizenSources = {
  readCode: () => FILE,
  readBeside: (name) => (name.endsWith('.diff') ? DIFF : `log of ${name}\n\nend\n`),
  readPicture: (name) => `data:${name}`,
};

const picture = { says: 'la barre', picture: 'bar.png' };
const log = { says: 'le journal', log: 'run.log' };
const point = {
  says: 'La barre lit une variable.',
  code: { path: 'apps/pragma/bar.tsx', commit: 'da55aaf21', from: 19, to: 22 },
  seen: 'bottom: 252px',
  expected: 'bottom: 0px',
  readWith: 'Sentry',
};
const input = {
  title: 'La barre est à 252 px du bas',
  impact: {
    seen: { ...picture, mark: { left: 1, top: 32, width: 98, height: 12 } },
    expected: log,
    gestures: ['Il quitte Pragma.', 'Il revient.'],
    figures: [{ says: '6 pertes', measuredWith: 'Sentry' }],
  },
  chain: [[{ ...point, isLineOfDefect: true }], [point, { ...point, says: 'Sa voisine.' }]],
  trigger: { says: 'Revenir dans la page.', replay: 'pnpm replay' },
  root: {
    thought: 'un cas oublié',
    actually: 'un calcul inutile',
    kind: 'Method',
    proof: 'rejoué',
    source: 'WebKit',
  },
  detection: [{ layer: 'Tests', reason: 'hauteurs imaginées' }],
  options: ['a', 'b', 'c'].map((name) => ({ name, seenAt: 'chez nous', result: 'reste' })),
  correction: { says: 'Fixée.', diff: 'fix.diff', replayed: { before: picture, after: picture } },
  eradication: {
    says: 'Plus de calcul.',
    gone: 'la variable',
    diff: 'gone.diff',
    planted: { command: 'pnpm check', answer: 'refusé' },
    siblings: { command: 'rg viewport', found: ['Pragma seule'] },
    outOfOurHands: ['iOS'],
  },
  visibleChanges: ['La barre reste.', 'La liste aussi.'].map((says) => ({
    app: 'Pragma',
    says,
    before: picture,
    after: picture,
  })),
  check: { measure: 'pertes', command: 'sentry', today: '6', expected: '0', afterDays: 14 },
};

const parse = (changes: object = {}): Kaizen => kaizenSchema.parse({ ...input, ...changes });
const render = (...all: readonly Kaizen[]) =>
  renderKaizenPage(
    SHELL,
    PAGE,
    all.map((kaizen) => ({ kaizen, sources })),
  );

const cut = (from: number, to: number) => () =>
  render(
    parse({
      chain: [[{ ...point, isLineOfDefect: true, code: { ...point.code, from, to } }], [point]],
    }),
  );

function refuse(changes: object): string {
  const parsed = kaizenSchema.safeParse({ ...input, ...changes });
  return parsed.success ? 'accepted' : describeRefusal(parsed.error);
}

// @FollowsBlueprint test-pure-unit
describe('the piece of a kaizen', () => {
  it('refuses a point of the chain that shows no code', () => {
    const { code: _code, ...bare } = point;
    expect(refuse({ chain: [[{ ...point, isLineOfDefect: true }], [bare]] })).toContain(
      'chain.1.0.code: ',
    );
  });

  it('refuses a chain with no line of defect, and one with two', () => {
    const line = { ...point, isLineOfDefect: true };
    const message = 'chain: the chain has one line of defect, no more and no less';
    expect(refuse({ chain: [[point], [point]] })).toBe(message);
    expect(refuse({ chain: [[line], [line]] })).toBe(message);
  });

  it('refuses a chain of one point, two options and a blank sentence', () => {
    expect(refuse({ chain: [[{ ...point, isLineOfDefect: true }]] })).toContain('chain: ');
    expect(refuse({ options: input.options.slice(1) })).toContain('options: ');
    expect(refuse({ title: ' ' })).toContain('title: ');
  });

  it('refuses a snippet without a commit git can read', () => {
    const code = { ...point.code, commit: 'HEAD' };
    expect(refuse({ chain: [[{ ...point, isLineOfDefect: true, code }], [point]] })).toContain(
      'commit: ',
    );
    const long = { ...point.code, commit: `${'a'.repeat(40)}b` };
    expect(
      refuse({ chain: [[{ ...point, isLineOfDefect: true, code: long }], [point]] }),
    ).toContain('commit: ');
  });

  it('refuses each empty list and says so when the piece is no object', () => {
    expect(refuse({ impact: { ...input.impact, gestures: [] } })).toContain('impact.gestures: ');
    expect(refuse({ impact: { ...input.impact, figures: [] } })).toContain('impact.figures: ');
    expect(refuse({ detection: [] })).toContain('detection: ');
    expect(refuse({ chain: [[], [{ ...point, isLineOfDefect: true }]] })).toContain('chain.0: ');
    const parsed = kaizenSchema.safeParse(null);
    expect(parsed.success ? '' : describeRefusal(parsed.error)).toMatch(/^kaizen\.json: /u);
    expect(refuse({ title: '', detection: [] })).toMatch(/^title: .*\ndetection: .*$/u);
  });
});

describe('the page of the kaizens', () => {
  it('draws a whole kaizen, then one with nothing optional', () => {
    const { eradication, correction } = input;
    const bare = parse({
      title: 'Le second',
      visibleChanges: [],
      correction: { ...correction, replayed: null },
      eradication: { ...eradication, planted: null, outOfOurHands: [] },
    });
    expect(render(parse(), bare).replaceAll('><', '>\n<')).toMatchSnapshot();
  });

  it('keeps the spaces of a French quotation and the signs of the code', () => {
    const html = render(parse({ title: '« a » & "b"' }));
    expect(html).toContain('«\u00A0a\u00A0» &amp; &quot;b&quot;');
  });

  it('has no tab for changes nobody will see', () => {
    const html = render(parse({ visibleChanges: [] }));
    expect(html).toContain('</section></main>');
    expect(html).not.toContain('Changements visibles');
  });

  it('numbers the kaizens in the summary, the choice and the views', () => {
    const html = render(parse(), parse({ title: 'Le second' }));
    expect(html).toContain('<option value="1">2. Le second</option>');
    expect(html).toContain('data-p="1"><b>2. Le second</b>');
    expect(html.match(/data-of="1"/gu)).toHaveLength(4);
  });

  it('refuses lines the file does not hold', () => {
    expect(cut(40, 41)).toThrow(
      'apps/pragma/bar.tsx has 40 lines at da55aaf21, so 40 to 41 cannot be cut from it',
    );
    expect(cut(5, 4)).toThrow('so 5 to 4 cannot be cut');
    expect(cut(1, 1)()).toContain('bar.tsx:1</b>');
    expect(cut(40, 40)()).toContain('bar.tsx:40</b>');
  });

  it('refuses a shell that lost its place for the tabs', () => {
    expect(() => renderKaizenPage('<main></main>', PAGE, [])).toThrow(
      'page-shell.html no longer holds <section class="tab"',
    );
    expect(() => renderKaizenPage('<section class="tab">', PAGE, [])).toThrow('holds <section');
  });
});
