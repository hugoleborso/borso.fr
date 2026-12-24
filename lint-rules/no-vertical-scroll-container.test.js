import rule from './no-vertical-scroll-container.js';
import { createRuleTester } from './rule-tester.js';

// @FollowsBlueprint test-lint-rule
createRuleTester().run('no-vertical-scroll-container', rule, {
  valid: [
    'const strip = <ul className="flex overflow-x-auto gap-2">{chips}</ul>;',
    'const clip = <div className="overflow-hidden rounded-md">{cover}</div>;',
    'const list = <ul className="flex flex-col gap-1">{results}</ul>;',
    'const label = "overflow-y-auto";',
    'const word = <p className="[overflow-wrap:anywhere] overflow-x-[auto]">{text}</p>;',
    'const strip = <ul className="[overflow-x:auto] [overflow:auto_hidden] overflow-y-[hidden]">{chips}</ul>;',
    'const strip = <ul style={{ overflowX: "auto", overflow: "hidden", height: "auto" }}>{chips}</ul>;',
    'const strip = <ul style={{ overflow: "auto hidden", [overflowY]: "auto", overflowY: 0 }}>{chips}</ul>;',
    'const chart = <Chart options={{ overflowY: "auto" }} />;',
    'const options = { overflowY: "auto" }; const box = <div style={box} />;',
    {
      code: 'const body = <div data-sheet-body className="min-h-0 flex-1 overflow-y-auto">{children}</div>;',
      filename: 'apps/talos/site/src/components/molecules/Sheet.tsx',
      options: [{ unconvertedApps: ['talos'] }],
    },
  ],
  invalid: [
    {
      code: 'const body = <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>;',
      filename: 'apps/pragma/site/src/components/molecules/Sheet.tsx',
      options: [{ unconvertedApps: ['talos'] }],
      errors: [{ messageId: 'verticalScroll', data: { token: 'overflow-y-auto' } }],
    },
    {
      code: 'const list = <ul className="max-h-72 overflow-y-auto">{results}</ul>;',
      filename: 'apps/talos/site/src/components/organisms/WordList.tsx',
      options: [{ unconvertedApps: ['talos'] }],
      errors: [{ messageId: 'unconvertedVerticalScroll', data: { token: 'overflow-y-auto' } }],
    },
    {
      code: 'const list = <ul className="max-h-72 overflow-y-[auto]">{results}</ul>;',
      errors: [{ messageId: 'verticalScroll', data: { token: 'overflow-y-[auto]' } }],
    },
    {
      code: 'const list = <ul className="max-h-72 sm:overflow-[scroll]">{results}</ul>;',
      errors: [{ messageId: 'verticalScroll', data: { token: 'overflow-[scroll]' } }],
    },
    {
      code: 'const list = <ul className="max-h-72 overflow-[hidden_auto]">{results}</ul>;',
      errors: [{ messageId: 'verticalScroll', data: { token: 'overflow-[hidden_auto]' } }],
    },
    {
      code: 'const list = <ul className="max-h-72 [overflow-y:auto]">{results}</ul>;',
      errors: [{ messageId: 'verticalScroll', data: { token: '[overflow-y:auto]' } }],
    },
    {
      code: 'const list = <ul className="max-h-72 sm:[overflow:scroll]">{results}</ul>;',
      errors: [{ messageId: 'verticalScroll', data: { token: '[overflow:scroll]' } }],
    },
    {
      code: 'const list = <ul className="max-h-72 ![overflow:hidden_scroll]">{results}</ul>;',
      errors: [{ messageId: 'verticalScroll', data: { token: '[overflow:hidden_scroll]' } }],
    },
    {
      code: 'const list = <ul className="max-h-72 !overflow-y-auto">{results}</ul>;',
      errors: [{ messageId: 'verticalScroll', data: { token: 'overflow-y-auto' } }],
    },
    {
      code: 'const list = <ul className="max-h-72 sm:overflow-y-auto!">{results}</ul>;',
      errors: [{ messageId: 'verticalScroll', data: { token: 'overflow-y-auto' } }],
    },
    {
      code: "const list = <ul style={{ overflowY: 'auto' }}>{results}</ul>;",
      errors: [{ messageId: 'verticalScroll', data: { token: 'overflowY' } }],
    },
    {
      code: "const list = <ul style={{ 'overflow': 'scroll' }}>{results}</ul>;",
      errors: [{ messageId: 'verticalScroll', data: { token: 'overflow' } }],
    },
    {
      code: "const list = <ul style={{ overflow: 'hidden auto' }}>{results}</ul>;",
      errors: [{ messageId: 'verticalScroll', data: { token: 'overflow' } }],
    },
    {
      code: "const list = <ul style={{ overflowY: isOpen ? 'scroll' : 'hidden' }}>{results}</ul>;",
      errors: [{ messageId: 'verticalScroll', data: { token: 'overflowY' } }],
    },
    {
      code: 'const list = <ul className="max-h-72 overflow-y-auto">{results}</ul>;',
      errors: [{ messageId: 'verticalScroll', data: { token: 'overflow-y-auto' } }],
    },
    {
      code: 'const BODY_CLASS = "min-h-0 flex-auto sm:overflow-scroll";',
      errors: [{ messageId: 'verticalScroll', data: { token: 'overflow-scroll' } }],
    },
    {
      code: 'const preview = <div className={composeClassName("p-4", "overflow-auto")} />;',
      errors: [{ messageId: 'verticalScroll', data: { token: 'overflow-auto' } }],
    },
    {
      code: 'const lines = <div className="overflow-y-scroll">{lines}</div>;',
      filename: 'apps/pragma/site/src/components/molecules/Sheet.tsx',
      errors: [{ messageId: 'verticalScroll' }],
    },
  ],
});

createRuleTester('apps/pragma/site/src/components/molecules/sheet.variants.ts', { jsx: false }).run(
  'no-vertical-scroll-container (variants file)',
  rule,
  {
    valid: [
      {
        code: 'export const sheetBodyVariants = cva("overflow-y-auto");',
        filename: 'apps/talos/site/src/components/molecules/sheet.variants.ts',
        options: [{ unconvertedApps: ['talos'] }],
      },
    ],
    invalid: [
      {
        code: 'export const listVariants = cva("overflow-y-auto");',
        filename: 'apps/pragma/site/src/components/molecules/list.variants.ts',
        errors: [{ messageId: 'verticalScroll' }],
      },
    ],
  },
);
