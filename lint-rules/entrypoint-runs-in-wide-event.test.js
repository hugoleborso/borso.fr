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
    'export const handler = reportHandlerFailures(buildSocketAnswer(runInWideEvent, buildSocketReply));',
    'export const started = startServer();',
    'const handler = handle(app); export { handler };',
    'async function answer() { return await runInWideEvent({}, run); } export { answer as handler };',
    'const http = handle(app); export const handler = async (event) => isSweep(event) ? await runInWideEvent({}, sweep) : await http(event);',
    'const http = handle(app); export const handler = async (event) => { if (isSweep(event)) { await runInWideEvent({}, sweep); return; } return http(event); };',
    'const http = handle(app); export const handler = async (event) => { try { return await http(event); } finally { await flush(); } };',
    'export const handler = async () => { const rows = await runInWideEvent({}, run); return rows.length; };',
    'export const handler = async (event) => { switch (event.kind) { case "a": case "b": return await runInWideEvent({}, a); default: return await runInWideEvent({}, b); } };',
    'export const handler = async (event) => { if (event.a) return await runInWideEvent({}, a); else return await runInWideEvent({}, b); };',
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
    ...[
      'export const handler = async (event) => { if (event.isWarmup) return; await runInWideEvent({}, run); };',
      'export const handler = async (event) => { if (isSweep(event)) return await runInWideEvent({}, sweep); return await answer(event); };',
      'export const handler = async (event) => { if (isSweep(event)) { await runInWideEvent({}, sweep); } };',
      'export const handler = async (event) => { if (!event.id) throw new Error("no id"); return await runInWideEvent({}, run); };',
      'export const handler = async (event) => isSweep(event) ? await runInWideEvent({}, sweep) : await answer(event);',
      'export const handler = async (event) => isKnown(event) && (await runInWideEvent({}, run));',
      'export const handler = async (event) => { switch (event.kind) { case "a": return await runInWideEvent({}, a); } };',
      'export const handler = async (event) => { switch (event.kind) { case "a": return await runInWideEvent({}, a); default: return 1; } };',
      'export const handler = async () => { later(() => runInWideEvent({}, run)); };',
      'async function answer() { return await runInWideEvent({}, run); } export const handler = combine(answer, sweep);',
      'const handler = async () => await archiveExport(); export { handler };',
      'const answer = () => handler(); const handler = () => answer(); export { handler };',
      'export const handler = createHandler();',
      "export { handler }; import { handler } from './other';",
    ].map((code) => ({ code, errors: [{ messageId: 'handlerOutsideWideEvent' }] })),
    ...[
      "new Hono().get('/api/health', answer).use('*', recordWideEvents);",
      "new Hono().on('GET', '/api/health', answer).use('*', recordWideEvents);",
      "new Hono().route('/api', router).use('*', recordWideEvents).get('/', answer);",
      "const app = new Hono(); app.post('/api', answer); app.use('*', recordWideEvents);",
    ].map((code) => ({
      code,
      filename: compositionRoot,
      errors: [{ messageId: 'middlewareNotMounted' }],
    })),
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
