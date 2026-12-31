import rule from './no-hand-kept-wait.js';
import { createRuleTester } from './rule-tester.js';

const errors = [{ messageId: 'handKeptWait' }];
const PANEL = 'apps/talos/site/src/components/organisms/Panel.tsx';
const SLOT = 'const [busy, setBusy] = useState(null);';
const RELEASED = 'onSettled: () => { setBusy(null); }';
const TAP = 'const tap = (slug) => { setBusy(slug); punch.mutate(slug); };';

// @FollowsBlueprint test-lint-rule
createRuleTester(PANEL).run('no-hand-kept-wait', rule, {
  valid: [
    {
      name: 'a refusal cleared before the send and shown after it',
      code: 'const Form = () => { const [failure, setFailure] = useState(null); const save = async () => { setFailure(null); try { await send(); } catch (error) { setFailure(error); } }; };',
    },
    {
      name: 'a sheet opened by a tap and closed by the answer',
      code: 'const List = () => { const [openId, setOpenId] = useState(null); const open = (id) => setOpenId(id); const save = async () => { await send(); setOpenId(null); }; };',
    },
    {
      name: 'a list of the rows being sent',
      code: 'const List = () => { const [leaving, setLeaving] = useState([]); const save = async (id) => { setLeaving((ids) => [...ids, id]); await send(id); setLeaving((ids) => ids.filter((other) => other !== id)); }; };',
    },
    {
      name: 'a form checked before it is sent',
      code: 'const Form = () => { const [key, setKey] = useState(null); const save = async () => { setKey(isRight ? null : WRONG); await send(); setKey(null); }; };',
    },
    {
      name: 'a copy told after it is made',
      code: 'const Share = () => { const [isCopied, setIsCopied] = useState(false); const share = async () => { await copy(); setIsCopied(true); }; const press = () => { share().catch(() => setIsCopied(false)); }; };',
    },
    {
      name: 'a sheet opened on a tap that sends, and closed by the answer to another send',
      code: 'const List = () => { const [openId, setOpenId] = useState(null); const read = useMutation({ mutationFn }); const save = useMutation({ mutationFn, onSuccess: () => setOpenId(null) }); const open = (id) => { setOpenId(id); read.mutate(id); }; };',
    },
    {
      name: 'a refusal kept by the mutation, and cleared by the tap',
      code: 'const Form = () => { const [failure, setFailure] = useState(null); const save = useMutation({ mutationFn, onError: setFailure }); const press = () => { setFailure(null); save.mutate(); }; };',
    },
    {
      name: 'a sheet opened by a tap and closed by the mutation',
      code: 'const List = () => { const [openId, setOpenId] = useState(null); const save = useMutation({ mutationFn, onSuccess: () => setOpenId(null) }); const open = (id) => setOpenId(id); const press = () => save.mutate(openId); };',
    },
  ],
  invalid: [
    {
      name: 'the lock of the punch panel',
      code: `const Panel = () => { ${SLOT} const punch = async (slug) => { setBusy(slug); try { await send(slug); } finally { setBusy(null); } }; };`,
      errors,
    },
    {
      name: 'emptied in finally()',
      code: `const Panel = () => { ${SLOT} const punch = (slug) => { setBusy(slug); return send(slug).finally(() => setBusy(null)); }; };`,
      errors,
    },
    {
      name: 'emptied by a callback of the mutation',
      code: `const Panel = () => { ${SLOT} const punch = (slug) => { setBusy(slug); punches.mutate({ slug }, { onSettled: () => setBusy(null) }); }; };`,
      errors,
    },
    {
      name: 'emptied with undefined',
      code: 'const Panel = () => { const [busy, setBusy] = React.useState(); const punch = async (slug) => { setBusy(slug); await send(slug); setBusy(undefined); }; };',
      errors,
    },
    {
      name: 'emptied with an empty text',
      code: "const Panel = () => { const [busy, setBusy] = useState(''); const punch = async (slug) => { setBusy(slug); await send(slug); setBusy(''); }; };",
      errors,
    },
    {
      name: 'kept by a reducer',
      code: "const Panel = () => { const [busy, show] = useReducer(keep, ''); const punch = async (slug) => { show(slug); await send(slug); show(''); }; };",
      errors,
    },
    {
      name: 'kept by a store',
      code: 'const Panel = () => { const punch = async (slug) => { store.hold(slug); await send(slug); store.hold(null); }; };',
      errors,
    },
    {
      name: 'kept by a ref',
      code: 'const Panel = () => { const busy = useRef(null); const punch = async (slug) => { if (busy.current !== null) return; busy.current = slug; await send(slug); busy.current = null; }; };',
      errors,
    },
    {
      name: 'a lock of the whole list',
      code: 'const Panel = () => { const [isBusy, setIsBusy] = useState(false); const punch = async (slug) => { setIsBusy(true); await send(slug); setIsBusy(false); }; };',
      errors,
    },
    {
      name: 'filled and emptied by helpers',
      code: `const Panel = () => { ${SLOT} function start(slug) { setBusy(slug); } const stop = () => setBusy(null); const punch = async (slug) => { start(slug); await send(slug); stop(); }; };`,
      errors,
    },
    {
      name: 'filled at the tap and emptied where the mutation is declared',
      code: `const Panel = () => { ${SLOT} const punch = useMutation({ mutationFn, ${RELEASED} }); ${TAP} };`,
      errors,
    },
    {
      name: 'emptied by a mutation of the application',
      code: `const Panel = () => { ${SLOT} const punch = usePunch({ ${RELEASED} }); ${TAP} };`,
      errors,
    },
    {
      name: 'emptied by the success and by the failure of the mutation',
      code: `const Panel = () => { ${SLOT} const punch = useMutation({ mutationFn, onSuccess: () => setBusy(null), onError() { setBusy(null); } }); ${TAP} };`,
      errors,
    },
    {
      name: 'filled in the markup, with the mutation taken apart',
      code: `const Panel = () => { ${SLOT} const { mutate: send } = useMutation({ mutationFn, ${RELEASED} }); return rows.map((slug) => <Tile onTap={() => { setBusy(slug); send(slug); }} />); };`,
      errors,
    },
    {
      name: 'emptied by a helper the mutation calls',
      code: `const Panel = () => { ${SLOT} const stop = () => setBusy(null); const punch = useMutation({ mutationFn, onSettled: () => stop() }); ${TAP} };`,
      errors,
    },
    {
      name: 'emptied by a helper given to the mutation',
      code: `const Panel = () => { ${SLOT} const stop = () => setBusy(null); const punch = useMutation({ mutationFn, onSettled: stop }); ${TAP} };`,
      errors,
    },
    {
      name: 'emptied for the row that was sent alone',
      code: `const Panel = () => { ${SLOT} const punch = useMutation({ mutationFn, onSettled: (_answer, _failure, sent) => setBusy((slug) => (slug === sent ? null : slug)) }); ${TAP} };`,
      errors,
    },
    {
      name: 'emptied by a memoised helper',
      code: `const Panel = () => { ${SLOT} const stop = useCallback(() => setBusy(null), []); const punch = useMutation({ mutationFn, onSettled: stop }); ${TAP} };`,
      errors,
    },
    {
      name: 'sent by a helper',
      code: `const Panel = () => { ${SLOT} const punch = useMutation({ mutationFn, ${RELEASED} }); const send = (slug) => punch.mutate(slug); const tap = (slug) => { setBusy(slug); send(slug); }; };`,
      errors,
    },
    {
      name: 'filled by the mutation when it leaves',
      code: `const Panel = () => { ${SLOT} return useMutation({ mutationFn, onMutate: (slug) => { setBusy(slug); }, ${RELEASED} }); };`,
      errors,
    },
  ],
});

const KEPT = `const run = () => { ${SLOT} const punch = async (slug) => { setBusy(slug); await send(slug); setBusy(null); }; };`;

for (const filename of [
  'apps/talos/site/src/lib/queue.store.ts',
  'apps/talos/site/src/components/organisms/Panel.test.tsx',
  'packages/shared/query-cache/panel.hook.ts',
]) {
  createRuleTester(filename, { jsx: false }).run(`no-hand-kept-wait in ${filename}`, rule, {
    valid: [KEPT],
    invalid: [],
  });
}

createRuleTester('apps/talos/site/src/lib/panel.hook.ts', { jsx: false }).run(
  'no-hand-kept-wait in a hook',
  rule,
  { valid: [], invalid: [{ code: KEPT, errors }] },
);
