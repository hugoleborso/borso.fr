import {
  createMountOrder,
  findExportedHandler,
  isCompositionRoot,
  isLambdaEntrypoint,
  isRecordedOnEveryPath,
} from './wide-event-coverage.js';

const WIDE_EVENT_MIDDLEWARE = 'recordWideEvents';

const HANDLER_MESSAGE =
  'This Lambda can answer outside a wide event, so a failed run leaves no line that tells what ' +
  'it was doing. Send every branch through `runInWideEvent`, or through `handle(app)`, whose app ' +
  'mounts `recordWideEvents`. See docs/standards/04-backend-architecture.md.';

const APP_MESSAGE =
  "This app has a route outside the wide event. Add `.use('*', recordWideEvents)` before the " +
  'first route. ' +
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
    if (isCompositionRoot(context.filename)) {
      const order = createMountOrder(WIDE_EVENT_MIDDLEWARE);
      return {
        CallExpression: order.observe,
        'Program:exit'(node) {
          if (!order.isMountedBeforeRoutes()) {
            context.report({ node, messageId: 'middlewareNotMounted' });
          }
        },
      };
    }
    if (!isLambdaEntrypoint(context.filename)) return {};
    return {
      Program(program) {
        const handler = findExportedHandler(program);
        if (handler === null || isRecordedOnEveryPath(program, handler.value)) return;
        context.report({ node: handler.statement, messageId: 'handlerOutsideWideEvent' });
      },
    };
  },
};
