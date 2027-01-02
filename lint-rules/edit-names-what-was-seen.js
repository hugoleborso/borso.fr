import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { isControllerFile } from './impurity.js';

const MESSAGE =
  '`{{schema}}` takes an edit and not what its author saw, so the later of two people wins in ' +
  'silence. Give it a `seen` field and refuse a stored value its author never saw, as ' +
  '`correctPunchInputSchema` and `didCorrectPunch` do in last-loop-lepin. When one person alone ' +
  'writes it, or the value says what was seen, as a switch does, disable the rule on the line ' +
  'with that reason. See docs/standards/04-backend-architecture.md, *Two changes to one thing*.';

const EDIT_METHODS = new Set(['put', 'patch']);
const SCHEMA_IMPORT_PATTERN = /\.schema$/;
const DECLARATION_PATTERN =
  /^(?:export )?const (\w+)\b[\s\S]*?(?=^(?:export |const |function |\/\/ |\/\*\*)|$(?![\s\S]))/gm;
const SEEN_PATTERN = /\b(?:seen\w*|\w+Seen)\b/;
const BODY_VALIDATOR_PATTERN = /(?<!Id|Slug|Path)Validator$/;
const NAME_PATTERN = /\w+/g;

export function isSeenAskedBy(schemaName, sourceText) {
  const declarations = new Map(
    [...sourceText.matchAll(DECLARATION_PATTERN)].map(([text, name]) => [name, text]),
  );
  const reached = new Set([schemaName]);
  for (const name of reached) {
    const text = declarations.get(name) ?? '';
    if (SEEN_PATTERN.test(text)) return true;
    for (const [used] of text.matchAll(NAME_PATTERN)) if (declarations.has(used)) reached.add(used);
  }
  return false;
}

function readBodySchema(argument) {
  if (argument.type === 'Identifier')
    return BODY_VALIDATOR_PATTERN.test(argument.name) ? argument.name : null;
  if (argument.type !== 'CallExpression' || argument.callee.name !== 'zValidator') return null;
  const [target, schema] = argument.arguments;
  return target?.value === 'json' && schema?.type === 'Identifier' ? schema.name : null;
}

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Require an edit route to take what its author saw.' },
    schema: [],
    messages: { editWithoutSeen: MESSAGE },
  },
  create(context) {
    if (!isControllerFile(context.filename) || context.filename.includes('/__test/')) return {};
    const schemaSources = new Map();
    return {
      ImportDeclaration(node) {
        if (!SCHEMA_IMPORT_PATTERN.test(node.source.value)) return;
        const file = path.join(path.dirname(context.filename), `${node.source.value}.ts`);
        if (!existsSync(file)) return;
        const sourceText = readFileSync(file, 'utf8');
        for (const { local } of node.specifiers) schemaSources.set(local.name, sourceText);
      },
      CallExpression(node) {
        const { type, property } = node.callee;
        if (type !== 'MemberExpression' || !EDIT_METHODS.has(property.name)) return;
        for (const argument of node.arguments) {
          const schema = readBodySchema(argument);
          const sourceText = schemaSources.get(schema);
          if (sourceText === undefined || isSeenAskedBy(schema, sourceText)) continue;
          context.report({ node: argument, messageId: 'editWithoutSeen', data: { schema } });
        }
      },
    };
  },
};
