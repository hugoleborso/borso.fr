import { html as drawDiff } from 'diff2html';
import { z } from 'zod';

const REPOSITORY = 'https://github.com/hugoleborso/borso.fr/blob';
const LINES_SHOWN_AROUND = 12;
const FEWEST_OPTIONS = 3;
const NBSP = '\u00A0';

const words = z.string().trim().min(1);
const QUOTED = /«[^»]*»|`[^`]*`/gu;
const NAMELESS =
  /(?<![\p{L}\p{N}’'-])(?:une?|quelques|plusieurs|certaine?s|diverse?s)\s+(?!fois|seule?\s)[\p{L}’'-]+|(?<=^|[.!?:]\s)(?:des\s+[\p{L}’'-]+|(?:ils?|elles?)\s+(?:croy|pens)ai\p{L}+)/iu;
const prose = words.superRefine((text, context) => {
  const nameless = NAMELESS.exec(text.replaceAll(QUOTED, '«»'))?.[0];
  if (nameless === undefined) return;
  context.addIssue(`« ${nameless} » names nothing, so write its exact name or its figure`);
});
const codeSchema = z.strictObject({
  path: words,
  commit: z.string().regex(/^[0-9a-f]{7,40}$/u),
  from: z.number().int().positive(),
  to: z.number().int().positive(),
});
const percent = z.number().min(0).max(100);
const markSchema = z.strictObject({ left: percent, top: percent, width: percent, height: percent });
const evidenceSchema = z.union([
  z.strictObject({ says: prose, picture: words, mark: markSchema.optional() }),
  z.strictObject({ says: prose, log: words }),
]);
const pointSchema = z.strictObject({
  says: prose,
  code: codeSchema,
  seen: prose,
  expected: prose,
  readWith: words,
  isLineOfDefect: z.boolean().default(false),
});
const replayedSchema = z.strictObject({ before: evidenceSchema, after: evidenceSchema });

export const kaizenSchema = z.strictObject({
  title: prose,
  impact: z.strictObject({
    seen: evidenceSchema,
    expected: evidenceSchema,
    gestures: z.array(prose).min(1),
    figures: z.array(z.strictObject({ says: prose, measuredWith: words })).min(1),
  }),
  chain: z
    .array(z.array(pointSchema).min(1))
    .min(2)
    .refine(
      (rows) => rows.flat().filter(({ isLineOfDefect }) => isLineOfDefect).length === 1,
      'the chain has one line of defect, no more and no less',
    ),
  trigger: z.strictObject({ says: prose, replay: words }),
  root: z.strictObject({
    thought: prose,
    actually: prose,
    kind: z.enum(['Man', 'Machine', 'Method', 'Material']),
    proof: prose,
    source: words,
  }),
  disagreements: z.array(prose).default([]),
  detection: z.array(z.strictObject({ layer: prose, reason: prose })).min(1),
  options: z
    .array(z.strictObject({ name: prose, seenAt: words, result: prose }))
    .min(FEWEST_OPTIONS),
  correction: z.strictObject({
    says: prose,
    diff: words,
    replayed: replayedSchema.nullable(),
  }),
  eradication: z.strictObject({
    says: prose,
    gone: prose,
    diff: words,
    planted: z.strictObject({ command: words, answer: words }).nullable(),
    siblings: z.strictObject({ command: words, found: z.array(prose) }),
    outOfOurHands: z.array(prose),
  }),
  visibleChanges: z.array(replayedSchema.extend({ app: words, says: prose })),
  check: z.strictObject({
    measure: prose,
    command: words,
    today: words,
    expected: words,
    afterDays: z.number().int().positive(),
  }),
});

export type Kaizen = z.infer<typeof kaizenSchema>;
type Code = z.infer<typeof codeSchema>;
type Evidence = z.infer<typeof evidenceSchema>;
type Point = z.infer<typeof pointSchema>;

interface PaintedLines {
  readonly path: string;
  readonly marked: readonly number[];
}

export interface KaizenSources {
  readonly readCode: (code: Pick<Code, 'path' | 'commit'>) => string;
  readonly readBeside: (name: string) => string;
  readonly readPicture: (name: string) => string;
  readonly paintCode: (code: string, painted: PaintedLines) => string;
}

const runShape = z.object({
  startTime: z.number(),
  result: z.object({
    pieces: z.array(
      z.object({
        piece: z.string(),
        remarks: z.array(z.object({ checkpoint: words, line: z.string(), ask: z.string() })),
      }),
    ),
  }),
});

export type Remark = z.infer<typeof runShape>['result']['pieces'][number]['remarks'][number];

export function findLastRemarks(
  runs: readonly unknown[],
  file: string,
): readonly Remark[] | undefined {
  return runs
    .flatMap((run) => {
      const read = runShape.safeParse(run);
      return read.success ? [read.data] : [];
    })
    .toSorted((one, other) => other.startTime - one.startTime)
    .flatMap(({ result }) => result.pieces)
    .find(({ piece }) => piece === file)?.remarks;
}

export interface SourcedKaizen {
  readonly kaizen: Kaizen;
  readonly remarks: readonly Remark[] | undefined;
  readonly sources: KaizenSources;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('"', '&quot;')
    .replaceAll('« ', `«${NBSP}`)
    .replaceAll(' »', `${NBSP}»`);
}

const renderText = (text: string): string =>
  escapeHtml(text).replaceAll(/`([^`]+)`/gu, '<code>$1</code>');

const renderLog = (log: string): string => `<pre tabindex="0">${escapeHtml(log.trimEnd())}</pre>`;

function dropSharedIndent(lines: readonly string[]): readonly string[] {
  const indents = lines.filter((line) => line.trim() !== '').map((line) => line.search(/\S/u));
  const shared = Math.min(...indents);
  return lines.map((line) => line.slice(shared));
}

const EXACT_NAME = /(?=.*[\p{L}\p{N}]{3})(?=.*[^\p{Ll}])/u;
const WORD_EDGE = /[\p{L}\p{N}_]/u;

function hasWholeName(held: string, name: string): boolean {
  const parts = held.split(name);
  return parts
    .slice(1)
    .some(
      (after, index) =>
        !WORD_EDGE.test(String(parts[index]).slice(-1)) && !WORD_EDGE.test(after.slice(0, 1)),
    );
}

function refuseNamesTheCodeLacks({ says, code }: Point, cut: readonly string[]): void {
  const names = [...says.matchAll(/`([^`]+)`/gu)].map(([, name]) => String(name));
  const held = [code.path, ...cut];
  if (names.some((name) => EXACT_NAME.test(name) && held.some((line) => hasWholeName(line, name))))
    return;
  throw new Error(
    `« ${says} » shows ${code.path} and names nothing of it: write between backticks one name its lines ${String(code.from)} to ${String(code.to)} hold`,
  );
}

function renderCode(point: Point, sources: KaizenSources): string {
  const { code } = point;
  const lines = sources.readCode(code).split('\n');
  if (code.from > code.to || code.to > lines.length) {
    throw new Error(
      `${code.path} has ${String(lines.length)} lines at ${code.commit}, so ${String(code.from)} to ${String(code.to)} cannot be cut from it`,
    );
  }
  refuseNamesTheCodeLacks(point, lines.slice(code.from - 1, code.to));
  const start = Math.max(0, code.from - 1 - LINES_SHOWN_AROUND);
  const around = lines.slice(start, code.to + LINES_SHOWN_AROUND);
  const isCut = (index: number) => start + index + 1 >= code.from && start + index < code.to;
  const link = `${REPOSITORY}/${code.commit}/${code.path}#L${String(code.from)}-L${String(code.to)}`;
  const nameStart = code.path.lastIndexOf('/') + 1;
  const name = `${code.path.slice(nameStart)}:${String(code.from)}`;
  const paint = (shown: readonly string[], marked: readonly number[]) =>
    sources.paintCode(dropSharedIndent(shown).join('\n'), { path: code.path, marked });
  const cut = paint(lines.slice(code.from - 1, code.to), []);
  const context = paint(
    around,
    around.flatMap((_line, index) => (isCut(index) ? [index + 1] : [])),
  );
  return `<a class="path" href="${escapeHtml(link)}"><b>${escapeHtml(name)}</b><span>${escapeHtml(code.path.slice(0, nameStart))}</span></a>${cut}<details><summary>Le code autour</summary>${context}</details>`;
}

const renderDiff = (name: string, sources: KaizenSources): string =>
  drawDiff(sources.readBeside(name), { drawFileList: false, matching: 'words' });

function renderMark(mark: z.infer<typeof markSchema> | undefined): string {
  if (mark === undefined) return '';
  const { left, top, width, height } = mark;
  return `<div class="mark" style="left:${String(left)}%;top:${String(top)}%;width:${String(width)}%;height:${String(height)}%"></div>`;
}

function renderEvidence(evidence: Evidence, sources: KaizenSources): string {
  const shown =
    'picture' in evidence
      ? `<div class="shot"><img alt="${escapeHtml(evidence.says)}" src="${sources.readPicture(evidence.picture)}">${renderMark(evidence.mark)}</div>`
      : renderLog(sources.readBeside(evidence.log));
  return `${shown}<p>${renderText(evidence.says)}</p>`;
}

function renderPair(
  [firstName, first]: readonly [string, Evidence],
  [secondName, second]: readonly [string, Evidence],
  sources: KaizenSources,
): string {
  return `<div class="pair"><div><h4 class="bad">${firstName}</h4>${renderEvidence(first, sources)}</div><div><h4 class="good">${secondName}</h4>${renderEvidence(second, sources)}</div></div>`;
}

function renderPoint(point: Point, sources: KaizenSources): string {
  const mark = point.isLineOfDefect ? '<span class="here">La ligne du défaut</span>' : '';
  return `<div class="node${point.isLineOfDefect ? ' line' : ''}">${mark}<b>${renderText(point.says)}</b>${renderCode(point, sources)}<div class="two"><div><small>Obtenu</small>${renderText(point.seen)}</div><div><small>Attendu</small>${renderText(point.expected)}</div></div><p class="with">Lu avec ${renderText(point.readWith)}</p></div>`;
}

const renderItem = (title: string, text: string): string =>
  `<li><b>${renderText(title)}</b><span class="why">${renderText(text)}</span></li>`;

const renderList = (items: readonly string[]): string => `<ul class="items">${items.join('')}</ul>`;

function renderImpact({ kaizen, sources }: SourcedKaizen): string {
  const { seen, expected, gestures, figures } = kaizen.impact;
  return `${renderPair(['Obtenu', seen], ['Attendu', expected], sources)}<h4>Ses gestes</h4><ol class="items">${gestures
    .map((gesture) => `<li>${renderText(gesture)}</li>`)
    .join(
      '',
    )}</ol><h4>Mesuré</h4>${renderList(figures.map(({ says, measuredWith }) => renderItem(says, measuredWith)))}`;
}

const isOnTheChain = ({ checkpoint }: Remark): boolean => checkpoint.startsWith('C');

const renderRemarks = (title: string, remarks: readonly Remark[]): string =>
  remarks.length === 0
    ? ''
    : `<h4 class="bad">${title}</h4>${renderList(remarks.map(({ checkpoint, line, ask }) => renderItem(`${checkpoint} : ${ask}`, line)))}`;

function renderChallenge(remarks: readonly Remark[] | undefined): string {
  if (remarks === undefined) {
    return '<h4 class="bad">Aucune relecture de cette chaîne dans les journaux de kaizen.js</h4>';
  }
  return renderRemarks(
    'Le dernier relecteur conteste encore la chaîne',
    remarks.filter(isOnTheChain),
  );
}

function renderCause({ kaizen, sources, remarks }: SourcedKaizen): string {
  const { root, chain, trigger, detection, disagreements } = kaizen;
  const toSettle =
    disagreements.length === 0
      ? ''
      : `<h4 class="bad">Désaccord avec le relecteur, à trancher</h4>${renderList(disagreements.map((one) => `<li>${renderText(one)}</li>`))}`;
  const why = '<div class="up">↑ parce que</div>';
  const rows = chain.map(
    (row) =>
      `<div class="row-of">${row.map((point) => renderPoint(point, sources)).join('')}</div>`,
  );
  const cause = `<div class="root"><h4>Cause racine</h4><p><b>On croyait</b><br>${renderText(root.thought)}</p><p><b>En fait</b><br>${renderText(root.actually)}</p></div>`;
  return `${cause}${renderChallenge(remarks)}${toSettle}<h4>Pour reproduire</h4><p>${renderText(trigger.says)}</p><p class="with">Se rejoue avec ${renderText(trigger.replay)}</p><h4>La chaîne causale</h4><div class="node"><b>${renderText(kaizen.impact.seen.says)}</b></div>${why}${rows.join(why)}${why}${cause}<details><summary>La preuve</summary><p>${renderText(root.proof)}</p><p class="with">${renderText(root.source)}</p></details><h4>Pourquoi personne ne l’a vu</h4>${renderList(detection.map(({ layer, reason }) => renderItem(layer, reason)))}`;
}

function renderCorrection({ kaizen, sources }: SourcedKaizen): string {
  const { says, diff, replayed } = kaizen.correction;
  const pictures =
    replayed === null
      ? ''
      : renderPair(['Avant', replayed.before], ['Après', replayed.after], sources);
  return `<p>${renderText(says)}</p>${renderDiff(diff, sources)}${pictures}<details><summary>Les options essayées</summary>${renderList(kaizen.options.map(({ name, seenAt, result }) => renderItem(name, `${result} (${seenAt})`)))}</details>`;
}

function renderEradication({ kaizen, sources, remarks = [] }: SourcedKaizen): string {
  const { says, gone, diff, planted, siblings, outOfOurHands } = kaizen.eradication;
  const { measure, today, expected, afterDays } = kaizen.check;
  const replanted =
    planted === null
      ? ''
      : `<h4>Le défaut réécrit ailleurs</h4>${renderLog(`$ ${planted.command}\n${planted.answer}`)}`;
  const left =
    outOfOurHands.length === 0
      ? ''
      : `<h4>Hors de nos mains</h4>${renderList(outOfOurHands.map((one) => `<li>${renderText(one)}</li>`))}`;
  const unanswered = renderRemarks(
    'Ce que les relecteurs remarquent encore, sans essai qui échoue',
    remarks.filter((one) => !isOnTheChain(one)),
  );
  return `<p>${renderText(says)}</p>${unanswered}<h4>Ce qui disparaît</h4><p>${renderText(gone)}</p>${renderDiff(diff, sources)}${replanted}<h4>Les cas semblables</h4>${renderList(
    [
      ...siblings.found.map((one) => `<li>${renderText(one)}</li>`),
      `<li class="with">${renderText(siblings.command)}</li>`,
    ],
  )}${left}<h4>Vérifié dans ${String(afterDays)} jours</h4>${renderList([renderItem(measure, `${today} aujourd’hui, ${expected} attendu`)])}`;
}

const VIEWS = [
  ['Problème', renderImpact],
  ['Cause', renderCause],
  ['Correction', renderCorrection],
  ['Éradication', renderEradication],
] as const;

function renderVisibleChanges({ kaizen, sources }: SourcedKaizen): string {
  return kaizen.visibleChanges
    .map(
      ({ app, says, before, after }) =>
        `<li><b>${renderText(app)}</b><p>${renderText(says)}</p>${renderPair(['Avant', before], ['Après', after], sources)}</li>`,
    )
    .join('');
}

function renderBody(all: readonly SourcedKaizen[]): string {
  const summary = all
    .map(
      ({ kaizen }, index) =>
        `<li><button class="pick-one" data-p="${String(index)}"><b>${String(index + 1)}. ${renderText(kaizen.title)}</b><span class="why">${renderText(kaizen.root.actually)}</span></button></li>`,
    )
    .join('');
  const options = all
    .map(
      ({ kaizen }, index) =>
        `<option value="${String(index)}">${String(index + 1)}. ${escapeHtml(kaizen.title)}</option>`,
    )
    .join('');
  const views = VIEWS.map(
    ([name, render]) =>
      `<div class="sub" data-n="${name}"><h3>${name}</h3><div class="chain" tabindex="0">${all
        .map((one, index) => `<div class="one" data-of="${String(index)}">${render(one)}</div>`)
        .join('')}</div></div>`,
  ).join('');
  const changes = all.map(renderVisibleChanges).join('');
  const visible =
    changes === ''
      ? ''
      : `<section class="tab" id="visible" data-tab="Changements visibles" data-open="0"><div class="top"><h2>Ce que tu verras changer</h2></div><ul class="list" tabindex="0">${changes}</ul></section>`;
  return `<section class="tab" id="resume" data-tab="Résumé" data-open="0"><div class="top"><h2>Les problèmes et leur cause</h2></div><ul class="list" tabindex="0">${summary}</ul></section><section class="tab" id="causes" data-tab="Analyses" data-open="0"><select id="choice" aria-label="Problème">${options}</select><div class="seg"></div><div class="subs">${views}</div></section>${visible}`;
}

const STYLE = `
      #choice { min-height: 44px; flex: none; width: 100%; font: 600 16px Geist, system-ui, sans-serif; color: var(--ink); background: var(--raised); border: 1px solid var(--rule2); border-radius: 10px; padding: 0 10px; text-overflow: ellipsis; }
      .one { display: grid; gap: 10px; font-size: 15px; line-height: 1.4; }
      h4 { margin: 8px 0 0; font-size: 14px; font-weight: 600; }
      h4.bad { color: var(--bad); } h4.good { color: var(--good); }
      .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
      .pair h4 { margin: 0 0 6px; } .pair img { width: 100%; } .pair p { font-size: 14px; margin-top: 6px; }
      pre { margin: 6px 0 0; font: 12px/1.55 ui-monospace, Menlo, monospace; background: var(--sunk); border-radius: 8px; padding: 8px 10px; white-space: pre-wrap; overflow-wrap: anywhere; }
      pre code { font: inherit; } pre .cut { background: var(--wsoft); }
      .d2h-file-wrapper { margin-top: 6px; border-radius: 8px; overflow: hidden; background: var(--sunk); }
      .d2h-file-header { padding: 8px 10px; font: 600 12px/1.4 ui-monospace, Menlo, monospace; overflow-wrap: anywhere; border-bottom: 1px solid var(--rule2); }
      .d2h-icon, .d2h-tag, .d2h-file-collapse, .d2h-code-linenumber, .d2h-info .d2h-code-line { display: none; }
      .d2h-diff-table { width: 100%; table-layout: fixed; border-collapse: collapse; font: 12px/1.55 ui-monospace, Menlo, monospace; }
      .d2h-diff-table td { padding: 0; } .d2h-info { height: 8px; }
      .d2h-code-line { display: grid; grid-template-columns: 2ch minmax(0, 1fr); padding: 1px 10px; }
      .d2h-code-line-ctn { white-space: pre-wrap; overflow-wrap: anywhere; }
      .d2h-del { background: color-mix(in srgb, var(--bad) 10%, transparent); } .d2h-ins { background: color-mix(in srgb, var(--good) 12%, transparent); }
      .d2h-code-line del, .d2h-code-line ins { text-decoration: none; border-radius: 3px; }
      .d2h-code-line del { background: color-mix(in srgb, var(--bad) 28%, transparent); } .d2h-code-line ins { background: color-mix(in srgb, var(--good) 32%, transparent); }
      code { font: 0.92em ui-monospace, Menlo, monospace; overflow-wrap: anywhere; }
      .path { display: block; margin-top: 6px; font: 13px/1.4 ui-monospace, Menlo, monospace; overflow-wrap: anywhere; }
      .path span { display: block; font-size: 12px; color: var(--soft); }
      .with { font-size: 13px; color: var(--soft); overflow-wrap: anywhere; }
      .two div { overflow-wrap: anywhere; } .node .with { margin-top: 6px; }
      .row-of { display: grid; gap: 8px; }
      .root { background: var(--ink); color: var(--paper); border-radius: 12px; padding: 12px 14px; }
      .root h4 { margin: 0 0 8px; }
      .root p + p { margin-top: 8px; }
      .items li { padding: 8px 0; border-bottom: 1px solid var(--rule); overflow-wrap: anywhere; } .items b { display: block; font-weight: 600; }
      ol.items { list-style: decimal inside; }
      .pick-one { display: block; width: 100%; min-height: 44px; padding: 0; text-align: left; }
      summary { min-height: 44px; display: flex; align-items: center; color: var(--accent); cursor: pointer; font-size: 14px; }
      summary::before { content: '›'; margin-right: 8px; } details[open] > summary::before { content: '⌄'; }
      @media (min-width: 1000px) { .row-of { grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); } #causes .subs { --cols: repeat(2, minmax(0, 1fr)); grid-template-rows: none; grid-auto-rows: minmax(0, 1fr); } #visible li { max-width: 760px; } }
`;

const SCRIPT = `
      {
        const choice = document.getElementById('choice');
        const see = (index) => {
          choice.value = index;
          for (const one of document.querySelectorAll('.one')) one.hidden = one.dataset.of !== String(index);
          for (const view of document.querySelectorAll('#causes .chain')) view.scrollTop = 0;
        };
        choice.addEventListener('change', () => see(choice.value));
        document.getElementById('resume').addEventListener('click', (event) => {
          const picked = event.target.closest('[data-p]');
          if (!picked) return;
          see(picked.dataset.p);
          document.getElementById('t-causes').click();
        });
        see(0);
      }
`;

function replaceBetween(text: string, [start, end]: readonly [string, string], by: string): string {
  const from = text.indexOf(start);
  const to = text.indexOf(end, from);
  if ([from, to].includes(-1)) throw new Error(`page-shell.html no longer holds ${start}`);
  return `${text.slice(0, from)}${by}${text.slice(to)}`;
}

// @FollowsBlueprint core-projection
export function renderKaizenPage(
  shell: string,
  page: { readonly subject: string; readonly state: string },
  all: readonly SourcedKaizen[],
): string {
  const subject = escapeHtml(page.subject);
  const replacements: readonly (readonly [string, string, string])[] = [
    ['<section class="tab"', '</main>', renderBody(all)],
    ['<title>TITLE', '</title>', `<title>${subject}`],
    ['<h1>SUBJECT', '</h1>', `<h1>${subject}`],
    ['<span>STATE', '</span>', `<span>${escapeHtml(page.state)}`],
  ];
  return replacements
    .reduce((html, [start, end, by]) => replaceBetween(html, [start, end], by), shell)
    .replace('</style>', () => `${STYLE}</style>`)
    .replace('</body>', () => `<script>${SCRIPT}</script></body>`);
}

export function describeRefusal(error: z.ZodError): string {
  return error.issues
    .map(({ path, message }) => `${path.map(String).join('.') || 'kaizen.json'}: ${message}`)
    .join('\n');
}
