import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { composeWireKey } from './scripts/changed-wires.core.ts';
import {
  LINK_MUTATOR,
  listUngradedWires,
  listUnnoticedWires,
} from './scripts/wiring-survivors.core.ts';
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

const { WIRING_KEYS } = process.env;
const wiresByFile = WIRING_KEYS ? JSON.parse(readFileSync(WIRING_KEYS, 'utf8')) : {};
const changedWires = new Set(Object.values(wiresByFile).flatMap(Object.keys));

const nothing = () => types.objectExpression([]);

const DROPPED_LINKS = [
  {
    kind: 'link',
    isCut: (path) => path.isCallExpression() || path.isOptionalCallExpression(),
    cut: (path) => [types.cloneNode(path.node.callee.object)],
  },
];

const CUTS = [
  { kind: 'statement', isCut: (path) => path.isStatement(), cut: () => [types.emptyStatement()] },
  {
    kind: 'property',
    isCut: (path) => path.isObjectMember(),
    cut: () => [types.spreadElement(nothing())],
  },
  {
    kind: 'attribute',
    isCut: (path) => path.isJSXAttribute(),
    cut: () => [types.jsxSpreadAttribute(nothing())],
  },
  {
    kind: 'element',
    isCut: isInsideAnElement,
    cut: () => [types.jsxExpressionContainer(types.nullLiteral())],
  },
  {
    kind: 'value',
    isCut: (path) => path.isExpression(),
    cut: () => [types.identifier('undefined')],
  },
  { kind: 'list', isCut: (path) => path.isExpression(), cut: () => [types.arrayExpression()] },
  {
    kind: 'item',
    isCut: (path) => path.isExpression(),
    cut: () => [types.identifier('undefined')],
  },
  {
    kind: 'condition',
    isCut: (path) => path.isExpression(),
    cut: () => [types.booleanLiteral(true), types.booleanLiteral(false)],
  },
];

function isInsideAnElement(path) {
  return path.isJSXElement() && (path.parentPath.isJSXElement() || path.parentPath.isJSXFragment());
}

function defineMutator(name, cuts) {
  return {
    name,
    *mutate(path) {
      for (const { kind, isCut, cut } of cuts) {
        const isChanged = () => changedWires.has(composeWireKey({ kind, ...path.node.loc }));
        if (isCut(path) && isChanged()) yield* cut(path);
      }
    },
  };
}

allMutators.splice(
  0,
  allMutators.length,
  defineMutator('Wiring', CUTS),
  defineMutator(LINK_MUTATOR, DROPPED_LINKS),
);

const canPlaceExpression = expressionMutantPlacer.canPlace;

function switchADroppedElementOutsideTheText() {
  expressionMutantPlacer.canPlace = (path) => canPlaceExpression(path) && !isInsideAnElement(path);
}

switchADroppedElementOutsideTheText();

const REPORTER = 'unnoticed-wires';
const FAILURE_EXIT_CODE = 1;

class UnnoticedWiresReporter {
  onMutationTestReportReady({ files }) {
    const unnoticed = listUnnoticedWires(files, wiresByFile);
    const ungraded = listUngradedWires(files, wiresByFile);
    writeFileSync(`${WIRING_KEYS}.graded`, '');
    if (ungraded.length > 0) process.exitCode = FAILURE_EXIT_CODE;
    process.stdout.write(
      [
        `\n[wiring-survivors] ${unnoticed.length} line(s) no test would miss`,
        ...unnoticed,
        ...(ungraded.length > 0
          ? [
              `[wiring-survivors] ${ungraded.length} line(s) not graded, so run them again`,
              ...ungraded,
            ]
          : []),
        '',
      ].join('\n'),
    );
  }
}

export const strykerPlugins = [
  { kind: 'Reporter', name: REPORTER, injectableClass: UnnoticedWiresReporter },
];

const LONGER_THAN_A_TEST_THAT_FAILS_TWICE_MILLISECONDS = 90_000;

const config = defineStrykerConfig({
  mutate: [],
  vitest: { configFile: fileURLToPath(new URL('./vitest.wiring.config.js', import.meta.url)) },
});

export default {
  ...config,
  ignoreStatic: false,
  timeoutMS: LONGER_THAN_A_TEST_THAT_FAILS_TWICE_MILLISECONDS,
  plugins: [...config.plugins, fileURLToPath(import.meta.url)],
  reporters: ['progress-append-only', REPORTER],
};
