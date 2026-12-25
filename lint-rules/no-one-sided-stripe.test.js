import { createRuleTester } from './rule-tester.js';
import rule from './no-one-sided-stripe.js';

const stripes = (count) => Array.from({ length: count }, () => ({ messageId: 'stripe' }));

// @FollowsBlueprint test-lint-rule
createRuleTester().run('no-one-sided-stripe', rule, {
  valid: [
    'const divider = <span className="border-parchment-edge border-t pt-1.5" />;',
    'const rule = <header className="border-b-2 border-ink" />;',
    'const ticket = <div className="border-l-4 border-dashed border-ink" />;',
    'const framed = <div className="rounded-panel border-4 border-gold" />;',
    'const banded = <div className="border-y-4" />;',
    'const coloured = <div className="border border-l-red-800" />;',
    'const divider = <div style={{ borderLeft: "1px solid red" }} />;',
    'const ticket = <div style={{ borderTop: `4px dashed ${paint}` }} />;',
    'const flat = <div style={{ borderLeftWidth: 1 }} />;',
    'const divider = <div className="border-l-[0.125rem] border-b-2!" />;',
    'const divider = <div style={{ borderLeft: "0.125rem solid red" }} />;',
    'const framed = <div style={{ border: "5px solid red", borderColor: paint }} />;',
    'const moved = <div style={{ borderLeft: edge, [borderLeftColor]: paint }} />;',
  ],
  invalid: [
    { code: 'const card = <div className="rounded-panel border-l-4 p-2" />;', errors: stripes(1) },
    {
      code: 'const tray = <div className={clsx("p-2", { "border-l-8": isOwn })} />;',
      errors: stripes(1),
    },
    { code: 'const tile = <div className="sm:border-b-3" />;', errors: stripes(1) },
    { code: 'const notice = cva("text-sm", { tone: "border-s-4 bg-white" });', errors: stripes(1) },
    { code: 'const row = <li className={`border-t-[5px] ${tone}`} />;', errors: stripes(1) },
    {
      code: 'const row = <li style={{ borderLeft: `5px solid ${paint.body}` }} />;',
      errors: stripes(1),
    },
    {
      code: 'const row = <li style={{ borderInlineStart: "4px solid red" }} />;',
      errors: stripes(1),
    },
    { code: 'const row = <li style={{ borderRightWidth: 6 }} />;', errors: stripes(1) },
    { code: 'const row = <li className="border-l-[0.5rem] p-2" />;', errors: stripes(1) },
    { code: 'const row = <li className="border-l-[.25em]" />;', errors: stripes(1) },
    { code: 'const row = <li className="border-l-4! p-2" />;', errors: stripes(1) },
    { code: 'const row = <li className="sm:!border-l-4" />;', errors: stripes(1) },
    { code: 'const row = <li className="border-l-[5px]!" />;', errors: stripes(1) },
    { code: 'const row = <li style={{ borderLeft: "0.5rem solid red" }} />;', errors: stripes(1) },
    { code: 'const row = <li style={{ borderTopWidth: ".25em" }} />;', errors: stripes(1) },
    { code: 'const STYLE = { borderTop: "4px solid red" };', errors: stripes(1) },
    { code: 'const row = <li style={{ borderBottomColor: paint?.body }} />;', errors: stripes(1) },
  ],
});
