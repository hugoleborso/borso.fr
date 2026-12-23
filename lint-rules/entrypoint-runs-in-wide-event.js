import {
  findHandlerDeclaration,
  isCompositionRoot,
  isLambdaEntrypoint,
  isMiddlewareMount,
  isOnlyTheHonoAdapter,
  isWideEventRun,
} from './wide-event-coverage.js';

const WIDE_EVENT_MIDDLEWARE = 'recordWideEvents';

const HANDLER_MESSAGE =
  'This Lambda answers outside a wide event, so a failed run leaves no line that tells what it ' +
  'was doing. Run the work in `runInWideEvent`, or export only `handle(app)`, whose app mounts ' +
  '`recordWideEvents`. See docs/standards/04-backend-architecture.md.';

const APP_MESSAGE =
  "This app does not mount the wide event on every route. Add `.use('*', recordWideEvents)`. " +
  'See docs/standards/04-backend-architecture.md.';

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Require every Lambda entry point to run inside one wide event.' },
    schema: [],
    messages: { handlerOutsideWideEvent: HANDLER_MESSAGE, middlewareNotMounted: APP_MESSAGE },
  },
  create(context) {
    const isRoot = isCompositionRoot(context.filename);
    if (!isRoot && !isLambdaEntrypoint(context.filename)) return {};
    let isRecorded = false;
    return {
      CallExpression(node) {
        isRecorded ||= isRoot
          ? isMiddlewareMount(node, WIDE_EVENT_MIDDLEWARE)
          : isWideEventRun(node);
      },
      'Program:exit'(program) {
        if (isRecorded) return;
        if (isRoot) {
          context.report({ node: program, messageId: 'middlewareNotMounted' });
          return;
        }
        const handler = findHandlerDeclaration(program);
        if (handler === null || isOnlyTheHonoAdapter(handler.initializer)) return;
        context.report({ node: handler.statement, messageId: 'handlerOutsideWideEvent' });
      },
    };
  },
};
