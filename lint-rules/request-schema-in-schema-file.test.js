import rule from './request-schema-in-schema-file.js';
import { createRuleTester } from './rule-tester.js';

const BARS = '/repo/apps/pragma/api/src/bars/bars.controller.ts';
const TOOLS = '/repo/apps/pragma/api/src/bars/bars-tools.controller.ts';
const SCHEMA = '/repo/apps/pragma/api/src/bars/bars.schema.ts';
const IMPORTS =
  "import { zValidator } from '@hono/zod-validator'; import { z } from 'zod'; import { barSlotSchema } from './bars.schema'; ";
const TWO_BOUNDS = 'z.object({ opensAt: z.iso.datetime(), closesAt: z.iso.datetime() })';
const errors = [{ messageId: 'schemaElsewhere' }];

// @FollowsBlueprint test-lint-rule
createRuleTester().run('request-schema-in-schema-file', rule, {
  valid: [
    {
      name: 'a route that takes the schema of its slice',
      code: `${IMPORTS}app.put('/', zValidator('json', barSlotSchema), save);`,
      filename: BARS,
    },
    {
      name: 'a tool that takes the schema of its slice',
      code: `${IMPORTS}defineTool({ inputSchema: barSlotSchema });`,
      filename: TOOLS,
    },
    {
      name: 'a tool that takes no field',
      code: `${IMPORTS}defineTool({ inputSchema: z.object({}) });`,
      filename: TOOLS,
    },
    {
      name: 'an adapter that hands a tool on',
      code: 'server.registerTool(tool.name, { inputSchema: tool.inputSchema });',
      filename: '/repo/apps/pragma/api/src/mcp/mcp-server.adapter.ts',
    },
    {
      name: 'the checked values, the headers and one part of the path',
      code: "read(context.req.valid('json'), context.req.raw.headers, context.req.param('id'));",
      filename: BARS,
    },
    {
      name: 'the answer of another service',
      code: 'const body = await response.json(); client.query(text); fetched.raw.json(); read();',
      filename: BARS,
    },
    {
      name: 'a function of the same name from elsewhere',
      code: `import { zValidator } from './own'; import { z } from 'zod'; zValidator('json', ${TWO_BOUNDS});`,
      filename: BARS,
    },
    {
      name: 'a validator beside the exported schema it takes, as in Talos',
      code: `import { zValidator } from '@hono/zod-validator'; import { z } from 'zod'; export const slotSchema = ${TWO_BOUNDS}; export const slotValidator = zValidator('json', slotSchema);`,
      filename: SCHEMA,
    },
    {
      name: 'the routes of a seeded preview',
      code: "seed(context.req.query('practice'));",
      filename: '/repo/apps/pragma/api/src/__test/test-seed.controller.ts',
    },
    {
      name: 'a test',
      code: `${IMPORTS}app.put('/', zValidator('json', ${TWO_BOUNDS}), save); context.req.json();`,
      filename: '/repo/apps/pragma/api/src/bars/bars.controller.test.ts',
    },
    {
      name: 'a file outside the API',
      code: `${IMPORTS}defineTool({ inputSchema: ${TWO_BOUNDS} });`,
      filename: '/repo/apps/pragma/site/src/bars.service.ts',
    },
  ],
  invalid: [
    {
      name: 'a validator beside a schema the file keeps for itself',
      code: `import { zValidator } from '@hono/zod-validator'; import { z } from 'zod'; const slotSchema = ${TWO_BOUNDS}; export const slotValidator = zValidator('json', slotSchema);`,
      filename: SCHEMA,
      errors,
    },
    {
      name: 'a schema the controller exports itself',
      code: `${IMPORTS}export const slotSchema = ${TWO_BOUNDS}; app.put('/', zValidator('json', slotSchema), save);`,
      filename: BARS,
      errors,
    },
    {
      name: 'two bounds written inside the route',
      code: `${IMPORTS}app.put('/', zValidator('json', ${TWO_BOUNDS}), save);`,
      filename: BARS,
      errors,
    },
    {
      name: 'two bounds written above the route, as statusUpdateSchema on 12 May',
      code: `${IMPORTS}const slotSchema = ${TWO_BOUNDS}; app.put('/', zValidator('json', slotSchema), save);`,
      filename: BARS,
      errors,
    },
    {
      name: 'a bound added to the schema of the slice',
      code: `${IMPORTS}app.put('/', zValidator('json', barSlotSchema.extend({ closesAt: z.iso.datetime() })), save);`,
      filename: BARS,
      errors,
    },
    {
      name: 'a schema imported from a file the check does not load',
      code: "import { zValidator as check } from '@hono/zod-validator'; import { slotSchema } from './slot.core'; app.put('/', check('json', slotSchema), save);",
      filename: BARS,
      errors,
    },
    {
      name: 'the validator of Hono, which takes a function',
      code: "import { validator } from 'hono/validator'; app.put('/', validator('json', (value) => value), save); validator();",
      filename: BARS,
      errors: [...errors, ...errors],
    },
    {
      name: 'two bounds written inside a tool, in a controller and in a service',
      code: `${IMPORTS}defineTool({ inputSchema: ${TWO_BOUNDS} });`,
      filename: TOOLS,
      errors,
    },
    {
      name: 'a tool whose schema a function builds',
      code: `${IMPORTS}defineTool({ inputSchema: buildSchema() }); defineTool({ inputSchema: z.object() }); defineTool({ inputSchema: z.array({}) });`,
      filename: '/repo/apps/pragma/api/src/bars/bars.service.ts',
      errors: [...errors, ...errors, ...errors],
    },
    {
      name: 'a body read with no schema',
      code: 'read(await context.req.json(), await context.req.raw.formData()); const { req } = context; req.query();',
      filename: BARS,
      errors: [...errors, ...errors, ...errors],
    },
  ],
});
