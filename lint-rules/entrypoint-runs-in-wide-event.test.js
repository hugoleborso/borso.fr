import rule from './entrypoint-runs-in-wide-event.js';
import { createRuleTester } from './rule-tester.js';

const lambda = 'apps/talos/api/src/main.export.ts';
const internalLambda = 'infra/cdk/src/internal/agent-reader/index.ts';
const compositionRoot = 'apps/talos/api/src/app.ts';

const silentHandler = 'export const handler = async () => await archiveExport();';

// @FollowsBlueprint test-lint-rule
createRuleTester(lambda, { jsx: false }).run('entrypoint-runs-in-wide-event', rule, {
  valid: [
    'export const handler = async () => await runInWideEvent({}, archiveExport);',
    'async function answer() { return await runInWideEvent({}, run); } export const handler = wrap(answer);',
    'export async function handler() { return await runInWideEvent({}, run); }',
    'const app = createApp(); export const handler = handle(app);',
    'const app = createApp(); export const handler = reportHandlerFailures(handle(app));',
    'export const started = startServer();',
    'const handler = createHandler(); export default 3;',
    { code: silentHandler, filename: 'apps/talos/api/src/main.dev.ts' },
    { code: silentHandler, filename: 'apps/talos/api/src/main.export.test.ts' },
    { code: silentHandler, filename: 'infra/cdk/src/internal/migration-runner/apply.ts' },
    {
      code: "new Hono().use('*', traceRequests).use('*', recordWideEvents).get('/', answer);",
      filename: compositionRoot,
    },
  ],
  invalid: [
    { code: silentHandler, errors: [{ messageId: 'handlerOutsideWideEvent' }] },
    {
      code: silentHandler,
      filename: 'apps/talos/api/src/main.ts',
      errors: [{ messageId: 'handlerOutsideWideEvent' }],
    },
    {
      code: 'export async function handler(event) { return await answerQuery(event); }',
      filename: internalLambda,
      errors: [{ messageId: 'handlerOutsideWideEvent' }],
    },
    {
      code: 'const httpHandler = handle(app); export const handler = async (event) => isSweep(event) ? sweep() : httpHandler(event);',
      errors: [{ messageId: 'handlerOutsideWideEvent', column: 33 }],
    },
    {
      code: 'export const handler = combine(handle(app), sweep);',
      errors: [{ messageId: 'handlerOutsideWideEvent' }],
    },
    {
      code: "new Hono().use('*', traceRequests).get('/', answer);",
      filename: compositionRoot,
      errors: [{ messageId: 'middlewareNotMounted' }],
    },
    {
      code: "new Hono().use().use('*').use('/api/today', recordWideEvents);",
      filename: compositionRoot,
      errors: [{ messageId: 'middlewareNotMounted' }],
    },
    {
      code: "import { recordWideEvents } from './wide'; use('*', recordWideEvents); register('*', recordWideEvents); hono.on('*', recordWideEvents);",
      filename: compositionRoot,
      errors: [{ messageId: 'middlewareNotMounted' }],
    },
    {
      code: "import { runInWideEvent } from './wide'; tools.runInWideEvent(); const settings = {}; export { settings }; export const { handler: other } = tools, handler = run;",
      errors: [{ messageId: 'handlerOutsideWideEvent' }],
    },
  ],
});
