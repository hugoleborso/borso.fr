import rule from './row-waits-for-itself.js';
import { createRuleTester } from './rule-tester.js';

const errors = [{ messageId: 'sharedWait' }];
const PANEL = 'apps/talos/site/src/components/organisms/Panel.tsx';

function drawList(attribute, inRow = '') {
  return `const Panel = ({ rows, isBusy, send, bids }) => { const isLeaving = useIsSending(send.sends, { id: rows[0].id }); return rows.map((row, position) => { ${inRow} return <Row key={row.id} ${attribute} />; }); };`;
}

// @FollowsBlueprint test-lint-rule
createRuleTester(PANEL).run('row-waits-for-itself', rule, {
  valid: [
    {
      name: 'the send of the row',
      code: 'const Panel = ({ rows, sends }) => rows.map((row) => <WaitOfRow {...rest} sends={sends} row={{ slug: row.slug }}>{(isSending) => <Row disabled={isSending} />}</WaitOfRow>);',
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
      code: 'const Panel = ({ card, send }) => listPresent(card).map((shown) => <Card key="card" title={shown} isDeclaring={useIsSending(send.sends, card)} />);',
    },
    { name: 'a value that never changes', code: drawList('disabled={false}') },
    { name: 'a bare attribute', code: drawList('disabled') },
    { name: 'a text shared by the rows', code: drawList('disabled="disabled"') },
    { name: 'an attribute that holds nothing', code: drawList('tone={isBusy}') },
    {
      name: 'a gesture that checks what it sends',
      code: drawList('onClick={() => { if (row.isPunched) return; send.mutate(row.id); }}'),
    },
    {
      name: 'a guard of the one send of a form',
      code: 'const Form = ({ send }) => { const save = () => { if (send.isPending) return; send.mutate(); }; return <button onClick={save} />; };',
    },
    { name: 'a guard outside any function', code: 'if (send.isPending) send.mutate(1);' },
    {
      name: 'a guard that sends nothing',
      code: 'const read = (query) => { if (query.isPending) return null; return query.data; };',
    },
    {
      name: 'a component that draws a gesture after its guard',
      code: 'const Panel = ({ send }) => { if (send.isPending) return null; return <button onClick={() => send.mutate()} />; };',
    },
    {
      name: 'a fact read beside a wait, in a gesture',
      code: 'const Panel = ({ send }) => { const { isWarned } = describe(send.isPending); return <Switch onChange={(isOn) => { if (isWarned) warn(); else send.mutate(isOn); }} />; };',
    },
    {
      name: 'a list that says it is being read',
      code: 'const Panel = ({ rows, query }) => <ul aria-busy={query.isPending}>{rows.map((row) => <Row key={row.slug} />)}</ul>;',
    },
    {
      name: 'a view that carries no wait',
      code: 'const Panel = ({ rows, look }) => rows.map((row) => ({ slug: row.slug, look }));',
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
    {
      name: 'a row wrapped in the wait of another',
      code: 'const Panel = ({ rows, sends, slug }) => rows.map((row) => <WaitOfRow sends={sends} row={{ slug }}>{(isSending) => <Row key={row.slug} disabled={isSending} />}</WaitOfRow>);',
      errors,
    },
    {
      name: 'a view of the rows computed before they are drawn',
      code: 'const Panel = ({ rows, send }) => { const isSending = send.isPending; const tiles = rows.map((row) => ({ slug: row.slug, isHeld: isSending })); return tiles.map((tile) => <Row key={tile.slug} disabled={tile.isHeld} />); };',
      errors,
    },
    {
      name: 'a fieldset around the list',
      code: 'const Panel = ({ rows, send }) => <fieldset disabled={send.isPending}>{rows.map((row) => <Row key={row.slug} />)}</fieldset>;',
      errors,
    },
    {
      name: 'a guard in the gesture of a row',
      code: 'const Panel = ({ send }) => { const isSending = send.isPending; const punch = (slug) => { if (isSending) return; send.mutate({ slug }); }; return punch; };',
      errors,
    },
    {
      name: 'a guard in a named function',
      code: 'function Panel({ send }) { function punch(slug) { if (send.isPending) return; send.mutateAsync({ slug }); } return punch; }',
      errors,
    },
    {
      name: 'a guard written on the row',
      code: drawList('onClick={() => { if (!send.isPending) send.mutate(row.id); }}'),
      errors,
    },
    { name: 'the last send', code: drawList('disabled={send.isPending}'), errors },
    {
      name: 'the send of what the rows share',
      code: drawList('disabled={useIsSending(send.sends, { editionSlug: edition.slug })}'),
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
    {
      name: 'a wait received from the parent, under another attribute',
      code: 'const Grid = ({ rows, isSending }) => rows.map((row) => <Row key={row.id} isLocked={isSending} />);',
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
