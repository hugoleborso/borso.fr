import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import {
  findExportedFunction,
  isAccountableForFields,
  isFieldWrite,
  isServiceFile,
} from './wide-event-coverage.js';

const MESSAGE =
  'This slice adds nothing to the wide event of the request, so a failure in it reads as a route ' +
  'and a status. Call `addWideEventFields` with the ids of the objects touched, the figures of ' +
  'the action and the decision taken, never a name, an address, free text or a code that grants ' +
  'access. See docs/standards/04-backend-architecture.md.';

function hasSiblingService(filename) {
  const folder = path.dirname(filename);
  return existsSync(folder) && readdirSync(folder).some(isServiceFile);
}

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Require every API service to add business fields to the wide event.' },
    schema: [],
    messages: { sliceAddsNoField: MESSAGE },
  },
  create(context) {
    if (!isAccountableForFields(context.filename, hasSiblingService(context.filename))) return {};
    let hasFieldWrite = false;
    return {
      CallExpression(node) {
        hasFieldWrite ||= isFieldWrite(node);
      },
      'Program:exit'(program) {
        const exportedFunction = findExportedFunction(program);
        if (hasFieldWrite || exportedFunction === undefined) return;
        context.report({ node: exportedFunction, messageId: 'sliceAddsNoField' });
      },
    };
  },
};
