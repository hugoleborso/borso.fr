import { describe, expect, it } from 'vitest';
import {
  describeRefusal,
  findLastRemarks,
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
  paintCode: (code, { path, marked }) =>
    `<pre data-of="${path}" data-marked="${marked.join()}">${code}</pre>`,
};

const picture = { says: 'la barre', picture: 'bar.png' };
const log = { says: 'le journal', log: 'run.log' };
const point = {
  says: '`bar.tsx` lit la hauteur.',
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
  chain: [
    [{ ...point, isLineOfDefect: true }],
    [point, { ...point, says: 'Sa voisine lit `bar.tsx`.' }],
  ],
  trigger: { says: 'Revenir dans la page.', replay: 'pnpm replay' },
  root: {
    thought: 'chaque cas oublié',
    actually: 'le calcul inutile',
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
    all.map((kaizen) => ({ kaizen, sources, remarks: [] })),
  );

const remark = (checkpoint: string) => ({
  checkpoint,
  line: `la ligne de ${checkpoint}`,
  ask: 'Pourquoi ?',
});

const journal = (startTime: number, piece: string, ...checkpoints: readonly string[]) => ({
  startTime,
  result: { outcome: 'ready', pieces: [{ piece, sha: 'a', remarks: checkpoints.map(remark) }] },
});

const cut = (from: number, to: number) => () =>
  render(
    parse({
      chain: [[{ ...point, isLineOfDefect: true, code: { ...point.code, from, to } }], [point]],
    }),
  );

const draw = (says: string) => () =>
  render(parse({ chain: [[{ ...point, isLineOfDefect: true, says }], [point]] }));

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

  it.each([
    ['Un script la place', 'Un script'],
    ['Stryker lit quelques lignes', 'quelques lignes'],
    ['Une règle', 'Une règle'],
    ['Stryker compte. Des tests passent', 'Des tests'],
    ['certaines pages', 'certaines pages'],
    ['plusieurs envois', 'plusieurs envois'],
    ['Il croyait la barre utile', 'Il croyait'],
  ])('refuses « %s », which names nothing', (title, nameless) => {
    expect(refuse({ title })).toBe(
      `title: « ${nameless} » names nothing, so write its exact name or its figure`,
    );
  });

  it.each([
    'L’un des deux envois part',
    'Aucune page, chacun la sienne',
    'Alice lit « Un réglage de Claude Code »',
    'Alice lance `git add une-page`',
    'La hauteur des onglets',
    'Alice ouvre une « Setlist » jaune',
    'Le test part une fois, sur un seul fichier',
  ])('accepts « %s »', (title) => {
    expect(refuse({ title })).toBe('accepted');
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

describe('the last review of a piece', () => {
  it('is read in the newest journal that holds the piece, whatever the others hold', () => {
    const runs = [
      { startTime: 9, result: null },
      journal(1, '/work/bar.json', 'C1'),
      journal(3, '/work/bar.json', 'C3'),
      journal(2, '/work/bar.json', 'C2'),
      journal(4, '/work/list.json', 'S4'),
    ];
    expect(findLastRemarks(runs, '/work/bar.json')).toEqual([remark('C3')]);
    expect(findLastRemarks(runs, '/work/none.json')).toBeUndefined();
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

  it('shows the root on top and again as the last link, and the trigger above the chain', () => {
    const html = render(parse());
    const [before = '', inside = '', after = ''] = html.split('<h4>Cause racine</h4>');
    expect(before).not.toContain('parce que');
    expect(inside).toContain('<h4>Pour reproduire</h4><p>Revenir dans la page.</p>');
    expect(inside.match(/parce que/gu)).toHaveLength(3);
    expect(inside).toMatch(/parce que<\/div><div class="root">$/u);
    expect(after).not.toContain('parce que');
  });

  it('shows each disagreement left with the challenger, right under the root', () => {
    expect(render(parse({ disagreements: ['C2 : `run.log` dit autre chose.'] }))).toContain(
      '</div><h4 class="bad">Désaccord avec le relecteur, à trancher</h4><ul class="items"><li>C2 : <code>run.log</code> dit autre chose.</li></ul><h4>Pour reproduire',
    );
    expect(render(parse())).not.toContain('Désaccord');
  });

  it('shows what the last reviewer still contests, the chain under the root and the rest under the eradication', () => {
    const html = renderKaizenPage(SHELL, PAGE, [
      { kaizen: parse(), sources, remarks: [remark('C6'), remark('S4')] },
    ]);
    expect(html).toContain(
      '</div><h4 class="bad">Le dernier relecteur conteste encore la chaîne</h4><ul class="items"><li><b>C6 : Pourquoi ?</b><span class="why">la ligne de C6</span></li></ul><h4>Pour reproduire',
    );
    expect(html).toContain(
      '<p>Plus de calcul.</p><h4 class="bad">Ce que les relecteurs remarquent encore, sans essai qui échoue</h4><ul class="items"><li><b>S4 : Pourquoi ?</b><span class="why">la ligne de S4</span></li></ul><h4>Ce qui disparaît',
    );
    expect(render(parse())).not.toContain('relecteur');
  });

  it('says so when no review of the chain was found', () => {
    const html = renderKaizenPage(SHELL, PAGE, [{ kaizen: parse(), sources, remarks: undefined }]);
    expect(html).toContain(
      '</div><h4 class="bad">Aucune relecture de cette chaîne dans les journaux de kaizen.js</h4><h4>Pour reproduire',
    );
    expect(html).toContain('<p>Plus de calcul.</p><h4>Ce qui disparaît');
  });

  it('keeps the spaces of a French quotation and the signs of the code', () => {
    const html = render(parse({ title: '« a » & "b"' }));
    expect(html).toContain('«\u00A0a\u00A0» &amp; &quot;b&quot;');
  });

  it('marks the words of a line that changed and draws no list of files', () => {
    const moved = DIFF.replace('-old', '-the first cat\n-an old dog').replace(
      '+new',
      '+an odd dog\n+the last cat',
    );
    const html = renderKaizenPage(SHELL, PAGE, [
      { kaizen: parse(), sources: { ...sources, readBeside: () => moved }, remarks: [] },
    ]);
    expect(html).toContain('an <del class="d2h-change">old</del> dog');
    expect(html).toContain('an <ins class="d2h-change">odd</ins> dog');
    expect(html).not.toContain('d2h-file-list');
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

  it('refuses a point that names nothing its own snippet holds', () => {
    expect(draw('Le moteur change de méthode')).toThrow(
      '« Le moteur change de méthode » shows apps/pragma/bar.tsx and names nothing of it: write between backticks one name its lines 19 to 22 hold',
    );
    expect(draw('`line23` déborde')).toThrow('names nothing of it');
    expect(draw('`line` déborde')).toThrow('names nothing of it');
    expect(draw('`20` déborde')).toThrow('names nothing of it');
    expect(draw('`const` déborde')).toThrow('names nothing of it');
    expect(draw('`pps/pragma` déborde')).toThrow('names nothing of it');
    expect(draw('`apps/pragm` déborde')).toThrow('names nothing of it');
    expect(draw('`line22` déborde')()).toContain('<code>line22</code> déborde');
    expect(draw('`line19` déborde')()).toContain('<code>line19</code> déborde');
    expect(draw('`Stryker` lit `apps/pragma`')()).toContain('<code>Stryker</code>');
  });

  it('refuses a shell that lost its place for the tabs', () => {
    expect(() => renderKaizenPage('<main></main>', PAGE, [])).toThrow(
      'page-shell.html no longer holds <section class="tab"',
    );
    expect(() => renderKaizenPage('<section class="tab">', PAGE, [])).toThrow('holds <section');
  });
});
