import { createRuleTester } from './rule-tester.js';
import rule from './wait-names-a-given-row.js';

const errors = [{ messageId: 'changingRow' }];
const FORM = 'apps/talos/site/src/components/organisms/Form.tsx';

function drawForm(before, row, props = '{ slug }') {
  return `const Form = (${props}) => { const send = useSave(); ${before} const isSaving = useIsSending(send.sends, ${row}); return <button disabled={isSaving} />; };`;
}

// @FollowsBlueprint test-lint-rule
createRuleTester(FORM).run('wait-names-a-given-row', rule, {
  valid: [
    { name: 'a row handed by the parent', code: drawForm('', '{ slug }') },
    {
      name: 'a row read from a query',
      code: drawForm('const { data } = useOpened(slug);', '{ slug: data.slug }'),
    },
    {
      name: 'the send of the form itself',
      code: 'const Form = () => { const isSaving = useSelector(form.store, (state) => state.isSubmitting); return <button disabled={isSaving} />; };',
    },
    { name: 'a value that names itself', code: drawForm('const row = { slug, row };', 'row') },
    { name: 'a value without a start', code: drawForm('let row;', 'row') },
    { name: 'a name nobody declares', code: drawForm('', '{ slug: undefined }') },
    { name: 'no row', code: 'const Form = () => useIsSending(sends);' },
    {
      name: 'the row of the list',
      code: 'const List = ({ rows }) => rows.map((row) => <WaitOfRow {...rest} sends={sends} row={{ slug: row.slug }}>{(isSending) => <Row isSending={isSending} />}</WaitOfRow>);',
    },
    {
      name: 'another component given the opened row',
      code: 'const List = () => { const [opened, setOpened] = useState(null); return <Sheet row={opened} />; };',
    },
  ],
  invalid: [
    {
      name: 'the field of a form of TanStack Form',
      code: drawForm(
        'const values = useSelector(form.store, (state) => state.values);',
        '{ slug: values.slug }',
      ),
      errors,
    },
    {
      name: 'the values read from the form',
      code: drawForm('', '{ slug: form.state.values.slug }', '{ form }'),
      errors,
    },
    {
      name: 'the field kept in a state',
      code: drawForm("const [slug, setSlug] = useState('');", '{ slug }', ''),
      errors,
    },
    {
      name: 'the last row pressed',
      code: drawForm(
        'const [last, setLast] = React.useState(null); const row = last === null ? null : { slug: last };',
        'row',
      ),
      errors,
    },
    {
      name: 'the last row pressed, kept in a ref',
      code: drawForm('const last = useRef(null);', '{ slug: last.current }'),
      errors,
    },
    {
      name: 'the last row pressed, kept by a reducer',
      code: drawForm('const [last, press] = useReducer(keep, null);', '{ slug: last }'),
      errors,
    },
    {
      name: 'a field drawn by the form',
      code: 'const Form = ({ form }) => <form.Field name="slug">{(field) => <WaitOfRow sends={sends} row={{ slug: field.state.value }}>{(isSending) => <button disabled={isSending} />}</WaitOfRow>}</form.Field>;',
      errors,
    },
  ],
});

for (const filename of [
  'apps/talos/site/src/components/organisms/Form.test.tsx',
  'packages/shared/query-cache/form.hook.tsx',
]) {
  createRuleTester(filename).run(`wait-names-a-given-row in ${filename}`, rule, {
    valid: [drawForm("const [slug, setSlug] = useState('');", '{ slug }', '')],
    invalid: [],
  });
}
