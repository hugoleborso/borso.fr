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

const HONO_ADAPTER = 'handle';

const EVERY_ROUTE = '*';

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

export function isWideEventRun(node) {
  return isCallTo(node, WIDE_EVENT_RUNNER);
}

export function isMiddlewareMount(node, middlewareName) {
  if (node.callee.type !== 'MemberExpression' || node.callee.property.name !== 'use') return false;
  const [path, middleware] = node.arguments;
  return path?.value === EVERY_ROUTE && middleware?.name === middlewareName;
}

export function isOnlyTheHonoAdapter(expression) {
  if (expression?.type !== 'CallExpression') return false;
  if (isCallTo(expression, HONO_ADAPTER)) return true;
  return expression.arguments.length === 1 && isOnlyTheHonoAdapter(expression.arguments[0]);
}

export function findExportedFunction(program) {
  return program.body.find((statement) => statement.declaration?.type === 'FunctionDeclaration');
}

export function findHandlerDeclaration(program) {
  for (const statement of program.body) {
    const { declaration } = statement;
    const candidates = declaration?.declarations ?? [declaration];
    const handler = candidates.find((candidate) => candidate?.id?.name === 'handler');
    if (handler !== undefined) return { statement, initializer: handler.init ?? null };
  }
  return null;
}
