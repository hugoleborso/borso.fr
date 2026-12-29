import {
  areInterchangeable,
  decidesOnFacts,
  isGuardClause,
  isLookupTableSwitch,
  isNamedResultOrPresenceTest,
  isNamedResultTest,
  isPlainValue,
  isWholeCondition,
  waitsForIdentifiers,
} from './decisions.js';
import { isPureFile, isTestPath } from './impurity.js';

const MESSAGE =
  'Move this decision into a pure function in a `.core.ts` or `.utils.ts` file. Read everything ' +
  'first, let one pure function return the finished view or outcome, and only draw or apply it ' +
  'here. A named const beside the condition does not move it: two facts combined, or two amounts ' +
  'ordered, are still a decision that no test reaches without standing up what the surrounding ' +
  'code touches. A test of null, undefined or a type, one fact on its own, and a guard clause on ' +
  'one fact are exempt. See docs/standards/02-purity-and-core-files.md.';

const WITHOUT_NAMED_DECISIONS = 'without-named-decisions';

function onlyPicksAClass(node) {
  let current = node.parent;
  while (current !== undefined && current !== null && current.type !== 'JSXOpeningElement') {
    if (current.type === 'JSXAttribute') {
      return /classname$/i.test(current.name.name);
    }
    current = current.parent;
  }
  return false;
}

function isInsideJsx(node) {
  let current = node.parent;
  while (current !== undefined && current !== null) {
    if (current.type === 'JSXExpressionContainer') {
      return true;
    }
    if (current.type === 'JSXElement' || current.type === 'JSXFragment') {
      return false;
    }
    current = current.parent;
  }
  return false;
}

function isRenderedByJsx(node) {
  const { parent } = node;
  if (parent.type === 'LogicalExpression' || parent.type === 'UnaryExpression') {
    return false;
  }
  if (
    (parent.type === 'ConditionalExpression' || parent.type === 'IfStatement') &&
    parent.test === node
  ) {
    return false;
  }
  return isInsideJsx(node);
}

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require every business decision to live in a pure `.core.ts` or `.utils.ts` file.',
    },
    schema: [{ enum: [WITHOUT_NAMED_DECISIONS] }],
    messages: { moveToPureFunction: MESSAGE },
  },
  create(context) {
    const { filename, sourceCode } = context;
    if (isPureFile(filename) || isTestPath(filename)) {
      return {};
    }

    const areNamedDecisionsRefused = context.options[0] === WITHOUT_NAMED_DECISIONS;

    function isNamedDecision(node) {
      return (
        areNamedDecisionsRefused &&
        decidesOnFacts(node) &&
        !onlyPicksAClass(node) &&
        !waitsForIdentifiers(node)
      );
    }

    function report(node) {
      context.report({ node, messageId: 'moveToPureFunction' });
    }

    return {
      IfStatement(node) {
        if (
          isNamedDecision(node.test) ||
          isGuardClause(node) ||
          isNamedResultOrPresenceTest(node.test)
        ) {
          return;
        }
        report(node);
      },
      ConditionalExpression(node) {
        if (
          isNamedDecision(node.test) ||
          isNamedResultOrPresenceTest(node.test) ||
          areInterchangeable(node.consequent, node.alternate, sourceCode)
        ) {
          return;
        }
        report(node);
      },
      SwitchStatement(node) {
        if (isLookupTableSwitch(node)) {
          return;
        }
        report(node);
      },
      BinaryExpression(node) {
        if (isNamedDecision(node) && isWholeCondition(node)) {
          report(node);
        }
      },
      LogicalExpression(node) {
        if (isNamedDecision(node)) {
          if (isWholeCondition(node)) {
            report(node);
          }
          return;
        }
        if (node.operator === '??' || !isRenderedByJsx(node)) {
          return;
        }
        if (isNamedResultTest(node.left) || isPlainValue(node.right)) {
          return;
        }
        report(node);
      },
    };
  },
};
