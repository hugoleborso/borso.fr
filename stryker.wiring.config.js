import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { listUnnoticedWires } from './scripts/wiring-survivors.core.ts';
import { defineStrykerConfig } from './stryker.shared.js';

const requireFromStryker = createRequire(
  createRequire(import.meta.url).resolve('@stryker-mutator/core'),
);
const instrumenterPath = requireFromStryker.resolve('@stryker-mutator/instrumenter');
const { types } = createRequire(instrumenterPath)('@babel/core');
const importFromInstrumenter = (path) =>
  import(new URL(path, pathToFileURL(instrumenterPath)).href);
const { allMutators } = await importFromInstrumenter('./mutators/mutate.js');
const { expressionMutantPlacer } = await importFromInstrumenter(
  './mutant-placers/expression-mutant-placer.js',
);

const PROP_A_TEST_CAN_MISS =
  /^(?:on[A-Z]|is[A-Z]|has[A-Z]|can[A-Z]|should[A-Z])|^(?:when|disabled|open|ref)$/u;

function readAttributeName(path) {
  const attribute = path.parentPath?.isJSXExpressionContainer() && path.parentPath.parentPath;
  return attribute && attribute.isJSXAttribute() ? attribute.node.name.name : null;
}

function isDroppableProp(path) {
  return PROP_A_TEST_CAN_MISS.test(readAttributeName(path) ?? '');
}

function isShorthandFlag(path) {
  return (
    path.isJSXAttribute() && !path.node.value && PROP_A_TEST_CAN_MISS.test(path.node.name.name)
  );
}

function isBareCall(path) {
  const { parentPath } = path;
  const isUnread =
    parentPath?.isUnaryExpression({ operator: 'void' }) || parentPath?.isAwaitExpression();
  return (
    (isUnread ? parentPath.parentPath : parentPath)?.isExpressionStatement() &&
    (path.isCallExpression() || path.isOptionalCallExpression())
  );
}

function isTestStrykerLeaves(path) {
  const { parentPath } = path;
  return (
    parentPath?.isConditionalExpression() &&
    parentPath.node.test === path.node &&
    !path.isBinaryExpression() &&
    !path.isLogicalExpression()
  );
}

function isInsideAnElement(path) {
  return path.isJSXElement() && (path.parentPath.isJSXElement() || path.parentPath.isJSXFragment());
}

function isDroppableComponent(path) {
  return isInsideAnElement(path) && !/^[a-z]/u.test(path.node.openingElement.name.name ?? '');
}

const wiringMutator = {
  name: 'Wiring',
  *mutate(path) {
    if (isDroppableComponent(path)) yield types.jsxExpressionContainer(types.nullLiteral());
    if (path.isExpression() && (isDroppableProp(path) || isBareCall(path))) {
      yield types.identifier('undefined');
    }
    if (isShorthandFlag(path)) {
      yield types.jsxAttribute(
        types.jsxIdentifier(path.node.name.name),
        types.jsxExpressionContainer(types.identifier('undefined')),
      );
    }
    if (isTestStrykerLeaves(path)) {
      yield types.booleanLiteral(true);
      yield types.booleanLiteral(false);
    }
  },
};

const KEPT_MUTATORS = new Set(['Wiring', 'ConditionalExpression']);

allMutators.push(wiringMutator);

const canPlaceExpression = expressionMutantPlacer.canPlace;

function switchADroppedComponentOutsideTheText() {
  expressionMutantPlacer.canPlace = (path) => canPlaceExpression(path) && !isInsideAnElement(path);
}

switchADroppedComponentOutsideTheText();

const IGNORER = 'no-test-reads-it';
const REPORTER = 'unnoticed-wires';

function isDrawingOnly(path) {
  if (path.isJSXAttribute()) return path.node.name.name === 'className';
  return path.isJSXElement() && path.node.openingElement.name.name === 'Icon';
}

const WHAT_TO_DO =
  'Write the test of each one a behaviour of the spec needs, and leave the others.';

class UnnoticedWiresReporter {
  onMutationTestReportReady({ files }) {
    const wires = listUnnoticedWires(files);
    process.stdout.write(
      [
        `\n[wiring-survivors] ${wires.length} wire(s) no test would miss`,
        ...wires,
        WHAT_TO_DO,
        '',
      ].join('\n'),
    );
  }
}

export const strykerPlugins = [
  {
    kind: 'Ignore',
    name: IGNORER,
    value: {
      shouldIgnore: (path) =>
        isDrawingOnly(path) ? 'read by the browser suites and the visual validation' : undefined,
    },
  },
  { kind: 'Reporter', name: REPORTER, injectableClass: UnnoticedWiresReporter },
];

const config = defineStrykerConfig({
  mutate: [],
  vitest: { configFile: fileURLToPath(new URL('./vitest.wiring.config.ts', import.meta.url)) },
});

export default {
  ...config,
  plugins: [...config.plugins, fileURLToPath(import.meta.url)],
  ignorers: [IGNORER],
  reporters: ['progress-append-only', REPORTER],
  mutator: {
    excludedMutations: allMutators
      .map(({ name }) => name)
      .filter((name) => !KEPT_MUTATORS.has(name)),
  },
};
