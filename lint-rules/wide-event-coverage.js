const API_SOURCE = /(?:^|\/)apps\/[^/]+\/api\/src\//;

const TEST_FILE = /\.test\.ts$/;

const TEST_SUPPORT_FOLDER = '/__test/';

const SERVICE_FILE = /\.service\.ts$/;

const CONTROLLER_FILE = /\.controller\.ts$/;

const COMPOSITION_ROOT = /(?:^|\/)apps\/[^/]+\/api\/src\/app\.ts$/;

const APP_ENTRYPOINT = /(?:^|\/)apps\/[^/]+\/api\/src\/main(?:\.[a-z-]+)?\.ts$/;

const DEVELOPMENT_ENTRYPOINT = /\/main\.dev\.ts$/;

const INTERNAL_ENTRYPOINT = /(?:^|\/)infra\/cdk\/src\/internal\/[^/]+\/index\.ts$/;

const FIELD_WRITERS = new Set(['addWideEventFields', 'countInWideEvent']);

const WIDE_EVENT_RUNNER = 'runInWideEvent';

const RECORDING_ADAPTERS = new Set(['handle', 'buildSocketAnswer']);

const HANDLER_NAME = 'handler';

const ROUTER_CLASS = 'Hono';

const ROUTE_METHODS = new Set(['get', 'post', 'put', 'patch', 'delete', 'all', 'route', 'mount']);

const METHOD_LIST_ROUTE = 'on';

const FUNCTION_TYPES = new Set([
  'FunctionDeclaration',
  'FunctionExpression',
  'ArrowFunctionExpression',
]);

const EVERY_ROUTE = '*';

const RECORDED = 'recorded';

const SILENT = 'silent';

const CONTINUES = 'continues';

// @FollowsBlueprint lint-rule-predicate
export function isServiceFile(filename) {
  return SERVICE_FILE.test(filename);
}

export function isAccountableForFields(filename, hasSiblingService) {
  if (!API_SOURCE.test(filename) || filename.includes(TEST_SUPPORT_FOLDER)) return false;
  return isServiceFile(filename) || (CONTROLLER_FILE.test(filename) && !hasSiblingService);
}

export function isLambdaEntrypoint(filename) {
  if (TEST_FILE.test(filename) || DEVELOPMENT_ENTRYPOINT.test(filename)) return false;
  return APP_ENTRYPOINT.test(filename) || INTERNAL_ENTRYPOINT.test(filename);
}

export function isCompositionRoot(filename) {
  return COMPOSITION_ROOT.test(filename);
}

function isCallTo(node, name) {
  return node.callee.name === name;
}

export function isFieldWrite(node) {
  return [...FIELD_WRITERS].some((writer) => isCallTo(node, writer));
}

function isWideEventRun(node) {
  return isCallTo(node, WIDE_EVENT_RUNNER);
}

function isEveryRouteMount(node, middlewareName) {
  if (node.callee.property.name !== 'use') return false;
  const [path, middleware] = node.arguments;
  return path?.value === EVERY_ROUTE && middleware?.name === middlewareName;
}

function isRouteRegistration(node) {
  if (node.callee.property.name === METHOD_LIST_ROUTE) return true;
  return ROUTE_METHODS.has(node.callee.property.name) && isRoutePath(node.arguments[0]);
}

function isRoutePath(argument) {
  return typeof argument?.value === 'string' && argument.value.startsWith('/');
}

export function createMountOrder(middlewareName) {
  let mountStart = Infinity;
  let firstRouteStart = Infinity;
  return {
    observe(node) {
      if (node.callee.type !== 'MemberExpression') return;
      const [start] = node.callee.property.range;
      if (isEveryRouteMount(node, middlewareName)) mountStart = Math.min(mountStart, start);
      if (isRouteRegistration(node)) firstRouteStart = Math.min(firstRouteStart, start);
    },
    isMountedBeforeRoutes() {
      return mountStart < firstRouteStart;
    },
  };
}

export function isOnlyARecordingAdapter(expression) {
  if (expression?.type !== 'CallExpression') return false;
  if (RECORDING_ADAPTERS.has(expression.callee.name)) return true;
  return expression.arguments.length === 1 && isOnlyARecordingAdapter(expression.arguments[0]);
}

function listDeclarations(statement) {
  const declaration = statement.type.startsWith('Export') ? statement.declaration : statement;
  if (declaration?.type === 'FunctionDeclaration') {
    return [{ name: declaration.id?.name, value: declaration, statement }];
  }
  if (declaration?.type !== 'VariableDeclaration') return [];
  return declaration.declarations.map(({ id, init }) => ({
    name: id.name,
    value: init,
    statement,
  }));
}

function findDeclaration(program, name) {
  return program.body.flatMap(listDeclarations).find((declared) => declared.name === name);
}

function listExportsOf(program, statement) {
  if (statement.type === 'ExportDefaultDeclaration') {
    return [{ exportedName: 'default', value: statement.declaration, statement }];
  }
  if (statement.type !== 'ExportNamedDeclaration' || statement.source) return [];
  const named = statement.specifiers.map(({ local, exported }) => ({
    statement,
    ...findDeclaration(program, local.name),
    exportedName: exported.name,
  }));
  const declared = listDeclarations(statement).map((entry) => ({
    ...entry,
    exportedName: entry.name,
  }));
  return [...declared, ...named];
}

function listExports(program) {
  return program.body.flatMap((statement) => listExportsOf(program, statement));
}

function isFunction(node) {
  return FUNCTION_TYPES.has(node?.type);
}

function doesWork(node) {
  if (isFunction(node)) return true;
  if (node?.type === 'NewExpression') return node.callee.name === ROUTER_CLASS;
  if (node?.type !== 'CallExpression') return false;
  if (node.callee.type === 'MemberExpression') return doesWork(node.callee.object);
  return node.arguments.some(doesWork);
}

export function findExportedWork(program) {
  return listExports(program).find(({ value }) => doesWork(value))?.statement;
}

export function findExportedHandler(program) {
  return listExports(program).find(({ exportedName }) => exportedName === HANDLER_NAME) ?? null;
}

function listChildren(node) {
  return Object.entries(node)
    .filter(([key]) => key !== 'parent')
    .flatMap(([, value]) => value)
    .filter((child) => typeof child?.type === 'string');
}

function leaveBranches(branches, isExhaustive) {
  if (branches.includes(SILENT)) return SILENT;
  const isRecorded = isExhaustive && branches.every((branch) => branch === RECORDED);
  return isRecorded ? RECORDED : CONTINUES;
}

export function isRecordedOnEveryPath(program, handlerValue) {
  const resolving = new Set();

  function isRecordedName(name) {
    if (resolving.has(name)) return false;
    resolving.add(name);
    const isRecorded = isRecordedHandler(findDeclaration(program, name)?.value);
    resolving.delete(name);
    return isRecorded;
  }

  function isRecordedHandler(value) {
    if (isOnlyARecordingAdapter(value)) return true;
    if (value?.type === 'Identifier') return isRecordedName(value.name);
    if (value?.type === 'CallExpression') {
      return value.arguments.length > 0 && value.arguments.every(isRecordedHandler);
    }
    if (!isFunction(value)) return false;
    if (value.body.type !== 'BlockStatement') return doesRecord(value.body);
    return leaveStatements(value.body.body) === RECORDED;
  }

  function isRecordedCall(node) {
    if (node.type !== 'CallExpression' || node.callee.type !== 'Identifier') return false;
    return isWideEventRun(node) || isRecordedName(node.callee.name);
  }

  function doesRecord(node) {
    if (node === null || isFunction(node)) return false;
    if (node.type === 'ConditionalExpression') {
      return doesRecord(node.consequent) && doesRecord(node.alternate);
    }
    if (node.type === 'LogicalExpression') return doesRecord(node.left);
    return isRecordedCall(node) || listChildren(node).some(doesRecord);
  }

  function leaveStatements(statements) {
    for (const statement of statements) {
      const exit = leaveStatement(statement);
      if (exit !== CONTINUES) return exit;
    }
    return CONTINUES;
  }

  function leaveStatement(statement) {
    switch (statement.type) {
      case 'BlockStatement':
        return leaveStatements(statement.body);
      case 'TryStatement':
        return leaveStatements([statement.block, ...[statement.finalizer].filter(Boolean)]);
      case 'IfStatement':
        return leaveBranches(
          [statement.consequent, statement.alternate].filter(Boolean).map(leaveStatement),
          statement.alternate !== null,
        );
      case 'SwitchStatement':
        return leaveBranches(
          statement.cases
            .filter(({ consequent }) => consequent.length > 0)
            .map(({ consequent }) => leaveStatements(consequent)),
          statement.cases.some(({ test }) => test === null),
        );
      case 'ReturnStatement':
      case 'ThrowStatement':
        return doesRecord(statement.argument) ? RECORDED : SILENT;
      default:
        return doesRecord(statement) ? RECORDED : CONTINUES;
    }
  }

  return isRecordedHandler(handlerValue);
}
