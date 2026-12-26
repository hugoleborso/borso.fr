import { createRuleTester } from './rule-tester.js';
import rule from './site-test-lists-sources-as-modules.js';

const ERRORS = [{ messageId: 'sourcesOutsideModuleGraph' }];

// @FollowsBlueprint test-lint-rule
createRuleTester('apps/pragma/site/src/screens-fit.test.tsx').run(
  'site-test-lists-sources-as-modules',
  rule,
  {
    valid: [
      "const MODULES = import.meta.glob(['./**/*.tsx', '!./**/*.test.tsx']);",
      "const CATALOGUES = import.meta.glob<unknown>('./*/*.json', { eager: true });",
      "import { readFileSync } from 'node:fs';\nreadFileSync('tokens.css', 'utf8');",
      'const glob = other.glob("./**/*.tsx", { query: "?raw" });',
      "it('resolves', () => {\n  const inner = import.meta.resolve('./App');\n});",
    ],
    invalid: [
      {
        code: "import { readdirSync, readFileSync } from 'node:fs';",
        errors: ERRORS,
      },
      { code: "import fs from 'node:fs';\nfs.readdirSync('.');", errors: ERRORS },
      {
        code: "const SOURCES = import.meta.glob<string>('./**/*.tsx', { query: '?raw', import: 'default', eager: true });",
        errors: ERRORS,
      },
      {
        code: "const SOURCES = import.meta.glob('./**/*.tsx', { 'query': '?raw', eager: true });",
        errors: ERRORS,
      },
      {
        code: "function read() {\n  const modules = import.meta.glob('./**/*.tsx');\n  return modules;\n}",
        errors: ERRORS,
      },
      {
        code: "describe('sources', () => {\n  const modules = import.meta.glob(['./**/*.tsx']);\n});",
        errors: ERRORS,
      },
      { code: "export const MODULES = import.meta.glob('./**/*.tsx');", errors: ERRORS },
    ],
  },
);

createRuleTester('apps/pragma/site/src/lib/sources.utils.ts', { jsx: false }).run(
  'site-test-lists-sources-as-modules (not a test)',
  rule,
  { valid: ["import { readdirSync } from 'node:fs';"], invalid: [] },
);

createRuleTester('apps/pragma/api/src/database/migrations.audit.test.ts', { jsx: false }).run(
  'site-test-lists-sources-as-modules (back end test)',
  rule,
  { valid: ["import { readdirSync } from 'node:fs';"], invalid: [] },
);
