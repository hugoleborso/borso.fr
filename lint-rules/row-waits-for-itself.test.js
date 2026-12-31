import rule from './row-waits-for-itself.js';
import { createRuleTester } from './rule-tester.js';

const errors = [{ messageId: 'sharedWait' }];
const PANEL = 'apps/talos/site/src/components/organisms/Panel.tsx';

function drawList(attribute, inRow = '') {
  return `const Panel = ({ rows, isBusy, send, bids }) => { const isLeaving = rows.some((row) => send.isPendingFor({ id: row.id })); return rows.map((row, position) => { ${inRow} return <Row key={row.id} ${attribute} />; }); };`;
}

// @FollowsBlueprint test-lint-rule
createRuleTester(PANEL).run('row-waits-for-itself', rule, {
  valid: [
    {
      name: 'the send of the row',
      code: drawList('disabled={send.isPendingFor({ slug: row.slug })}'),
    },
    { name: 'the place of the row', code: drawList('disabled={position === 0}') },
    {
      name: 'a wait that holds the rows it names alone',
      code: drawList('disabled={isBusy && row.isLast}'),
    },
    {
      name: 'a value read from the row above the markup',
      code: drawList('isDisabled={isHeld}', 'const { held: [isHeld = false] } = row;'),
    },
    {
      name: 'a value spread from the row',
      code: drawList('disabled={rest.isHeld}', 'const { id, ...rest } = row;'),
    },
    {
      name: 'the row of the list around it',
      code: 'const Panel = ({ days }) => days.map((day) => day.slots.map((slot) => <Row key={slot} disabled={day.isPast} />));',
    },
    {
      name: 'a value that is there or not, drawn once',
      code: 'const Panel = ({ card, send }) => listPresent(card).map((shown) => <Card key="card" title={shown} isDeclaring={send.isPendingFor(card)} />);',
    },
    { name: 'a value that never changes', code: drawList('disabled={false}') },
    { name: 'a bare attribute', code: drawList('disabled') },
    { name: 'a text shared by the rows', code: drawList('disabled="disabled"') },
    { name: 'an attribute that holds nothing', code: drawList('tone={isBusy}') },
    {
      name: 'a gesture that reads the last send',
      code: drawList('onClick={() => { if (!send.isPending) send.mutate(row.id); }}'),
    },
    {
      name: 'a value that names itself',
      code: drawList('tone={tone}').replace(
        'const isLeaving',
        'const tone = tone; const isLeaving',
      ),
    },
    { name: 'an attribute of another namespace', code: drawList('xlink:href={isBusy}') },
    {
      name: 'a button outside the list',
      code: 'const Panel = ({ isBusy }) => <button disabled={isBusy} />;',
    },
    {
      name: 'a callback that draws no row',
      code: 'const Panel = ({ isBusy }) => useMemo(() => <button disabled={isBusy} />, [isBusy]);',
    },
  ],
  invalid: [
    { name: 'the last send', code: drawList('disabled={send.isPending}'), errors },
    {
      name: 'the send of what the rows share',
      code: drawList('disabled={send.isPendingFor({ editionSlug: edition.slug })}'),
      errors,
    },
    { name: 'a wait handed down by the parent', code: drawList('isDisabled={isBusy}'), errors },
    { name: 'a wait of any row', code: drawList('disabled={isLeaving}'), errors },
    {
      name: 'a shared wait beside a fact of the row',
      code: drawList('disabled={row.isPunched || isBusy}'),
      errors,
    },
    {
      name: 'a shared wait named again inside the row',
      code: drawList('disabled={isHeld}', 'let isHidden; const isHeld = bids.length > 0;'),
      errors,
    },
    {
      name: 'the last send under another attribute',
      code: drawList('isLocked={send.isPending}'),
      errors,
    },
    {
      name: 'a wait of any row under another attribute',
      code: drawList('isLocked={isLeaving}'),
      errors,
    },
    { name: 'a count of sends', code: drawList('disabled={bids.length > 0}'), errors },
    {
      name: 'a field that has the name of the row',
      code: drawList('disabled={send.row || send.asks({ row: isBusy })}'),
      errors,
    },
    {
      name: 'a list drawn by flatMap with a function',
      code: 'const Panel = ({ rows, isBusy }) => rows.flatMap(function (row) { return [<Row key={row.id} aria-busy={isBusy} />]; });',
      errors,
    },
  ],
});

for (const filename of [
  'apps/talos/site/src/components/organisms/Panel.test.tsx',
  'packages/shared/fitted-text/panel.tsx',
]) {
  createRuleTester(filename).run(`row-waits-for-itself in ${filename}`, rule, {
    valid: [drawList('disabled={isBusy}')],
    invalid: [],
  });
}
