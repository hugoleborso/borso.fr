const MEASURE = /^measureOutbound(?:Call|Read)$/u;

const MESSAGE =
  'This call leaves the process without being counted, so the database client cannot refuse the ' +
  'key inserted after it, and the wide event does not show it. Wrap it in `measureOutboundCall`, ' +
  'or in `measureOutboundRead` when it changes nothing outside. ' +
  'See docs/standards/04-backend-architecture.md.';

function isMeasuring(node) {
  return node.type === 'CallExpression' && MEASURE.test(node.callee.name ?? '');
}

function isSentCommand({ callee, arguments: [command] }) {
  return (
    callee.type === 'MemberExpression' &&
    callee.property.name === 'send' &&
    command?.type === 'NewExpression'
  );
}

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Require every call that leaves the process to be measured.' },
    schema: [],
    messages: { callNotMeasured: MESSAGE },
  },
  create(context) {
    const report = (node) => context.report({ node, messageId: 'callNotMeasured' });
    const fetches = [];
    let isMeasuringSomewhere = false;
    return {
      CallExpression(node) {
        if (isMeasuring(node)) isMeasuringSomewhere = true;
        if (!isSentCommand(node)) return;
        if (!context.sourceCode.getAncestors(node).some(isMeasuring)) report(node);
      },
      Identifier(node) {
        const isName = node === node.parent.property || node === node.parent.key;
        if (node.name === 'fetch' && !isName) fetches.push(node);
      },
      'Program:exit'() {
        if (!isMeasuringSomewhere) fetches.forEach(report);
      },
    };
  },
};
