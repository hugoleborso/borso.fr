import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import rule, { isSeenAskedBy } from './edit-names-what-was-seen.js';
import { createRuleTester } from './rule-tester.js';

const controllerFile = resolve('apps/last-loop-lepin/api/src/punch/punch.controller.ts');
const IMPORT = `import { correctPunchInputSchema, createPunchInputSchema } from './punch.schema';`;
const editWith = (method, schema, target = 'json') =>
  `${IMPORT} router.${method}('/:id', zValidator('${target}', ${schema}), handler);`;

// @FollowsBlueprint test-lint-rule
createRuleTester(controllerFile, { jsx: false }).run('edit-names-what-was-seen', rule, {
  valid: [
    editWith('put', 'correctPunchInputSchema'),
    editWith('patch', 'correctPunchInputSchema'),
    editWith('post', 'createPunchInputSchema'),
    editWith('put', 'createPunchInputSchema', 'param'),
    `router.put('/:id', zValidator('json', localSchema), handler);`,
    `import { goneSchema } from './gone.schema'; router.put('/', zValidator('json', goneSchema));`,
    {
      code: editWith('put', 'createPunchInputSchema'),
      filename: resolve('apps/last-loop-lepin/api/src/punch/punch.service.ts'),
    },
  ],
  invalid: [
    {
      code: editWith('put', 'createPunchInputSchema'),
      errors: [{ messageId: 'editWithoutSeen', data: { schema: 'createPunchInputSchema' } }],
    },
    {
      code: editWith('patch', 'createPunchInputSchema'),
      errors: [{ messageId: 'editWithoutSeen' }],
    },
  ],
});

createRuleTester(resolve('apps/talos/api/src/todos/todos.controller.ts'), { jsx: false }).run(
  'edit-names-what-was-seen on a named validator',
  rule,
  {
    valid: [
      `import { todoIdValidator } from './todos.schema'; router.patch('/:id', todoIdValidator, handler);`,
    ],
    invalid: [
      {
        code: `import { todoIdValidator, updateTodoValidator } from './todos.schema'; router.patch('/:id', todoIdValidator, updateTodoValidator, handler);`,
        errors: [{ messageId: 'editWithoutSeen', data: { schema: 'updateTodoValidator' } }],
      },
    ],
  },
);

describe('isSeenAskedBy', () => {
  it.each([
    ['a schema that holds the field', 'const edit = z.object({ seen });', true],
    [
      'one built on another',
      'const base = z.object({ seen });\nconst edit = base.refine(ok);',
      true,
    ],
    ['a field named after what it holds', 'const edit = z.object({ seenBonuses: x });', true],
    [
      'a neighbour that asks for it',
      'const edit = z.object({ name });\nconst other = { seen };',
      false,
    ],
    ['two schemas that name each other', 'const edit = of(other);\nconst other = of(edit);', false],
    ['a schema declared nowhere', 'const other = { seen };', false],
  ])('reads %s', (_case, source, isAsked) => {
    expect(isSeenAskedBy('edit', source)).toBe(isAsked);
  });
});
