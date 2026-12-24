import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { parseSync } from 'oxc-parser';
import { forEachDescendant } from './ast-walk.js';
import { mutationOptionsOf, propertyValue } from './mutation-options.js';

const MESSAGE =
  'This refetches a key the same mutation optimistically wrote, which adds no data and can ' +
  'revert the user interface: an immediate `GET` after the write may be served by another ' +
  'Lambda on another DSQL connection that still sees the pre-commit snapshot. Reconcile from ' +
  'the mutation response instead. Refetching a key this mutation did not write is allowed, and ' +
  'is how a projection the client cannot derive stays honest. ' +
  'See docs/standards/06-data-fetching.md.';

const REFETCHING_METHOD_NAMES = new Set(['invalidateQueries', 'refetchQueries']);
const WAITING_REFETCH_NAME = 'refetchOnceWritesSettle';
const WRITING_METHOD_NAMES = new Set(['setQueryData', 'setQueriesData']);

const WRITING_HELPER_NAMES = new Set(['writeOptimistically', 'writeKeepingStaleness']);
const PREFIX_WRITING_HELPER_NAMES = new Set([
  'writeEachOptimistically',
  'writeEachKeepingStaleness',
]);

const FUNCTION_TYPES = new Set([
  'ArrowFunctionExpression',
  'FunctionExpression',
  'FunctionDeclaration',
]);

const DYNAMIC_SEGMENT = null;
const UNRESOLVED_KEY = null;

const RELATIVE_SOURCE_PATTERN = /^\.\.?\//;
const MODULE_PATH_SUFFIXES = ['', '.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx'];

function unwrapAssertion(node) {
  return node !== null && node !== undefined && node.type === 'TSAsExpression'
    ? unwrapAssertion(node.expression)
    : node;
}

function calledMethodName(node) {
  return node.type === 'CallExpression' &&
    node.callee.type === 'MemberExpression' &&
    node.callee.property.type === 'Identifier'
    ? node.callee.property.name
    : null;
}

/**
 * @Blueprint lint-rule-key-factory-model
 * @BlueprintName Query Key Factory Model
 * @BlueprintUsage Use when a rule has to decide whether two TanStack Query keys overlap, which is what tells a refetch of the written key from a refetch of a sibling.
 * @BlueprintDescription Expands each member of a key factory into its segments by following the spreads back to `all`, so `list()` reads as `['editions','list']` and an argument reads as a segment that matches anything. Overlap is then the prefix test TanStack itself applies. Each factory carries the scope of the module that declares it, so a factory imported through a relative path is modelled from that module's parsed source and its spreads resolve against that module's names. A member it cannot expand, and a factory it cannot read (a package import, a missing file, a name the module does not declare), both resolve to nothing rather than to an empty path, so the caller treats them as possibly overlapping instead of provably disjoint.
 */
function modelKeyFactories(programBody) {
  const factories = new Map();
  for (const statement of programBody) {
    const declaration =
      statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement;
    if (declaration === null || declaration.type !== 'VariableDeclaration') continue;
    for (const declarator of declaration.declarations) {
      const initialiser = unwrapAssertion(declarator.init);
      if (declarator.id.type !== 'Identifier' || initialiser?.type !== 'ObjectExpression') continue;
      const members = new Map();
      for (const property of initialiser.properties) {
        if (property.type !== 'Property' || property.key.type !== 'Identifier') continue;
        members.set(property.key.name, property.value);
      }
      if (members.size > 0) factories.set(declarator.id.name, { members, scope: factories });
    }
  }
  return factories;
}

function segmentsOfArray(elements, factories, expanding) {
  const segments = [];
  for (const element of elements) {
    if (element === null) return UNRESOLVED_KEY;
    if (element.type === 'SpreadElement') {
      const spread = expandMember(element.argument, factories, expanding);
      if (spread === UNRESOLVED_KEY) return UNRESOLVED_KEY;
      segments.push(...spread);
      continue;
    }
    segments.push(element.type === 'Literal' ? String(element.value) : DYNAMIC_SEGMENT);
  }
  return segments;
}

function expandMember(expression, factories, expanding) {
  const target = unwrapAssertion(expression);
  const reference =
    target?.type === 'CallExpression' ? unwrapAssertion(target.callee) : (target ?? null);
  if (
    reference === null ||
    reference.type !== 'MemberExpression' ||
    reference.object.type !== 'Identifier' ||
    reference.property.type !== 'Identifier'
  ) {
    return UNRESOLVED_KEY;
  }
  const factory = factories.get(reference.object.name);
  if (factory === undefined) return UNRESOLVED_KEY;
  return segmentsOfMember(factory, reference.property.name, expanding);
}

function segmentsOfMember(factory, memberName, expanding) {
  const declaration = factory.members.get(memberName);
  if (declaration === undefined || expanding.has(declaration)) return UNRESOLVED_KEY;
  const body = unwrapAssertion(
    FUNCTION_TYPES.has(declaration.type) ? declaration.body : declaration,
  );
  if (body?.type !== 'ArrayExpression') return UNRESOLVED_KEY;
  expanding.add(declaration);
  const segments = segmentsOfArray(body.elements, factory.scope, expanding);
  expanding.delete(declaration);
  return segments;
}

function readModuleFactories(modulePath) {
  for (const suffix of MODULE_PATH_SUFFIXES) {
    const candidate = `${modulePath}${suffix}`;
    if (statSync(candidate, { throwIfNoEntry: false })?.isFile() !== true) continue;
    const { program } = parseSync(candidate, readFileSync(candidate, 'utf8'));
    return modelKeyFactories(program.body);
  }
  return new Map();
}

function addImportedFactories(factories, imports, filename) {
  const modules = new Map();
  for (const { source, importedName, localName } of imports) {
    const modulePath = path.resolve(path.dirname(filename), source);
    if (!modules.has(modulePath)) modules.set(modulePath, readModuleFactories(modulePath));
    const factory = modules.get(modulePath).get(importedName);
    if (factory !== undefined) factories.set(localName, factory);
  }
}

function relativeImportsOf(declaration) {
  if (!RELATIVE_SOURCE_PATTERN.test(declaration.source.value)) return [];
  return declaration.specifiers
    .filter(
      (specifier) =>
        specifier.type === 'ImportSpecifier' && specifier.imported.type === 'Identifier',
    )
    .map((specifier) => ({
      source: declaration.source.value,
      importedName: specifier.imported.name,
      localName: specifier.local.name,
    }));
}

function segmentsOfKeyExpression(expression, factories, aliases) {
  const target = unwrapAssertion(expression);
  if (target?.type === 'Identifier') {
    const aliased = aliases.get(target.name);
    return aliased === undefined ? UNRESOLVED_KEY : aliased;
  }
  return expandMember(target, factories, new Set());
}

function coversWrittenKey(refetched, written) {
  if (refetched === UNRESOLVED_KEY || written === UNRESOLVED_KEY) return true;
  if (refetched.length > written.length) return false;
  return refetched.every(
    (segment, index) =>
      segment === DYNAMIC_SEGMENT ||
      written[index] === DYNAMIC_SEGMENT ||
      segment === written[index],
  );
}

function queryKeyArgumentOf(call) {
  const [argument] = call.arguments;
  const filters = unwrapAssertion(argument);
  if (filters === undefined || filters === null) return UNRESOLVED_KEY;
  if (filters.type !== 'ObjectExpression') return UNRESOLVED_KEY;
  for (const property of filters.properties) {
    if (
      property.type === 'Property' &&
      property.key.type === 'Identifier' &&
      property.key.name === 'queryKey'
    ) {
      return property.value;
    }
  }
  return UNRESOLVED_KEY;
}

function collectKeyAliases(scopeNode, factories) {
  const aliases = new Map();
  const record = (node) => {
    if (
      node.type !== 'VariableDeclarator' ||
      node.id.type !== 'Identifier' ||
      node.init === null ||
      node.init === undefined
    ) {
      return;
    }
    aliases.set(node.id.name, expandMember(node.init, factories, new Set()));
  };
  forEachDescendant(scopeNode, record);
  return aliases;
}

function referencedFunctionsOf(node, functionsByName) {
  return node.type === 'Identifier' ? (functionsByName.get(node.name) ?? []) : [];
}

function writtenKeysOfHelperCall(node, factories, aliases) {
  if (node.type !== 'CallExpression' || node.callee.type !== 'Identifier') return [];
  const isPrefix = PREFIX_WRITING_HELPER_NAMES.has(node.callee.name);
  if (!isPrefix && !WRITING_HELPER_NAMES.has(node.callee.name)) return [];
  const key = segmentsOfKeyExpression(node.arguments[1], factories, aliases);
  return [isPrefix && key !== UNRESOLVED_KEY ? [...key, DYNAMIC_SEGMENT] : key];
}

function collectWrittenKeys(scopeNode, factories, functionsByName, visited = new Set()) {
  visited.add(scopeNode);
  const aliases = collectKeyAliases(scopeNode, factories);
  const written = [];
  const record = (node) => {
    for (const called of referencedFunctionsOf(node, functionsByName)) {
      if (!visited.has(called)) {
        written.push(...collectWrittenKeys(called, factories, functionsByName, visited));
      }
    }
    written.push(...writtenKeysOfHelperCall(node, factories, aliases));
    const method = calledMethodName(node);
    if (method === null || !WRITING_METHOD_NAMES.has(method)) return;
    const [first] = node.arguments;
    if (first === undefined) return;
    const keyExpression =
      method === 'setQueriesData' ? queryKeyArgumentOf(node) : (first ?? UNRESOLVED_KEY);
    written.push(
      keyExpression === UNRESOLVED_KEY
        ? UNRESOLVED_KEY
        : segmentsOfKeyExpression(keyExpression, factories, aliases),
    );
  };
  record(scopeNode);
  forEachDescendant(scopeNode, record);
  return written;
}

function collectRefetches(scopeNode, factories, refetchingHelpers) {
  const aliases = collectKeyAliases(scopeNode, factories);
  const refetches = [];
  const record = (node) => {
    if (node.type !== 'CallExpression') return;
    const method = calledMethodName(node);
    if (method !== null && REFETCHING_METHOD_NAMES.has(method)) {
      const keyExpression = queryKeyArgumentOf(node);
      refetches.push({
        node,
        key:
          keyExpression === UNRESOLVED_KEY
            ? UNRESOLVED_KEY
            : segmentsOfKeyExpression(keyExpression, factories, aliases),
      });
      return;
    }
    if (node.callee.type !== 'Identifier') return;
    if (node.callee.name === WAITING_REFETCH_NAME) {
      const key = segmentsOfKeyExpression(node.arguments[2], factories, aliases);
      refetches.push({ node, key, isWaiting: true });
    }
    for (const { key, isWaiting } of refetchingHelpers.get(node.callee.name) ?? []) {
      refetches.push({ node, key, isWaiting });
    }
  };
  record(scopeNode);
  forEachDescendant(scopeNode, record);
  return refetches;
}

function declaredFunctionName(node) {
  if (node.type === 'FunctionDeclaration' && node.id !== null) return node.id.name;
  if (
    node.type === 'VariableDeclarator' &&
    node.id.type === 'Identifier' &&
    node.init !== null &&
    node.init !== undefined &&
    FUNCTION_TYPES.has(node.init.type)
  ) {
    return node.id.name;
  }
  return null;
}

/**
 * @Blueprint lint-rule-transitive-call
 * @BlueprintName Transitive Call Detection
 * @BlueprintUsage Use when a rule bans an operation that a helper in the same file can perform on the banned site's behalf.
 * @BlueprintDescription Names every same-file function whose body performs the banned operation, carrying forward what the rule needs to judge it, and only then walks the banned sites, treating a call to one of those names exactly like the operation itself. Deciding at `Program:exit` is what lets a helper declared below its caller count, and it is what stops the rule being defeated by the move a reader makes when a linter complains, which is to extract the call and give the helper a name asserting a property its body does not have.
 */
// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: {
      description: 'Reject a refetch of a query key the same mutation optimistically wrote.',
    },
    schema: [],
    messages: { refetchAfterOptimisticWrite: MESSAGE },
  },
  create(context) {
    const optimisticMutationOptions = [];
    const declaredFunctions = [];
    const relativeImports = [];
    let factories = new Map();

    return {
      Program(node) {
        factories = modelKeyFactories(node.body);
      },
      ImportDeclaration(node) {
        relativeImports.push(...relativeImportsOf(node));
      },
      ':function'(node) {
        const name = declaredFunctionName(node.parent) ?? declaredFunctionName(node);
        if (name !== null) declaredFunctions.push({ name, node });
      },
      CallExpression(node) {
        const options = mutationOptionsOf(node);
        if (propertyValue(options, 'onMutate') !== undefined) {
          optimisticMutationOptions.push(options);
        }
      },
      'Program:exit'() {
        if (optimisticMutationOptions.length === 0) return;
        addImportedFactories(factories, relativeImports, context.filename);
        const refetchingHelpers = new Map();
        const functionsByName = new Map();
        for (const { name, node } of declaredFunctions) {
          functionsByName.set(name, [...(functionsByName.get(name) ?? []), node]);
          const refetches = collectRefetches(node, factories, new Map());
          if (refetches.length > 0) refetchingHelpers.set(name, refetches);
        }
        for (const options of optimisticMutationOptions) {
          const written = collectWrittenKeys(
            propertyValue(options, 'onMutate'),
            factories,
            functionsByName,
          );
          const [refusalStart, refusalEnd] = propertyValue(options, 'onError')?.range ?? [];
          for (const refetch of collectRefetches(options, factories, refetchingHelpers)) {
            const [start] = refetch.node.range;
            if (refetch.isWaiting && start >= refusalStart && start < refusalEnd) continue;
            if (!written.some((key) => coversWrittenKey(refetch.key, key))) continue;
            context.report({ node: refetch.node, messageId: 'refetchAfterOptimisticWrite' });
          }
        }
      },
    };
  },
};
