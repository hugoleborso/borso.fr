import { onEveryModuleSource } from './module-source.js';
import { isSiteFile, toPosixPath } from './site-paths.js';

const VALUES_MESSAGE =
  '`{{name}}` belongs in `@borso/shared/persistence/browser/browser-storage`. Import ' +
  '`deviceStorage` or `tabStorage` from there and parse what it returns with ' +
  '`@borso/shared/persistence/browser/stored-value`, so a refused storage answers null ' +
  'and one outdated entry cannot empty a whole list. See docs/standards/06-data-fetching.md.';

const DATABASE_MESSAGE =
  '`{{name}}` belongs in `@borso/shared/persistence/browser/record-store`. Call ' +
  '`openRecordStore(settings)` from there: a phone aborts the write in progress when it ' +
  'suspends the app, and that module writes it again at once, in order. No module hands out ' +
  'the database. See docs/standards/06-data-fetching.md.';

const MESSAGE_ID_BY_GLOBAL = new Map([
  ['localStorage', 'browserStorageOutsideAdapter'],
  ['sessionStorage', 'browserStorageOutsideAdapter'],
]);
const DATABASE_NAMES = new Set(['indexedDB', 'IndexedDBAdapter']);
const OPENS_ITS_OWN_DATABASE = new Set(['startOfflineExecutor', 'OfflineExecutor']);
const DATABASE_LIBRARY_PATTERN = /^(idb|idb-keyval|dexie|localforage)(\/|$)/;
const DATABASE_ADAPTER_PATTERN =
  /(^|\/)packages\/shared\/persistence\/browser\/record-store\.adapter\.ts$/;
const GLOBAL_OBJECTS = new Set(['window', 'globalThis', 'self']);
const TEST_FILE_PATTERN = /\.(test|test-utils)\.[jt]sx?$|(^|\/)test-setup\.ts$/;

function isGuarded(filename, messageId) {
  if (TEST_FILE_PATTERN.test(filename)) return false;
  if (messageId === 'browserDatabaseOutsideAdapter')
    return !DATABASE_ADAPTER_PATTERN.test(filename);
  return isSiteFile(filename);
}

function isGlobalObject(node) {
  return node.type === 'Identifier' && GLOBAL_OBJECTS.has(node.name);
}

function isReadOffGlobal(property) {
  const declarator = property.parent.parent;
  const isDestructured = property.parent.type === 'ObjectPattern' && Boolean(declarator.init);
  return isDestructured && !property.shorthand && isGlobalObject(declarator.init);
}

function isStorageReference(node) {
  const parent = node.parent;
  if (parent.type === 'MemberExpression' && parent.property === node && !parent.computed) {
    return isGlobalObject(parent.object);
  }
  if (parent.type === 'Property' && parent.key === node && parent.value !== node) {
    return isReadOffGlobal(parent);
  }
  return !parent.type.startsWith('TS');
}

function isGivenStorage([settings]) {
  return (
    settings?.type === 'ObjectExpression' &&
    settings.properties.some(({ key }) => key?.name === 'storage')
  );
}

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Keep every browser storage call inside the browser storage adapter.' },
    schema: [],
    messages: {
      browserStorageOutsideAdapter: VALUES_MESSAGE,
      browserDatabaseOutsideAdapter: DATABASE_MESSAGE,
    },
  },
  create(context) {
    const filename = toPosixPath(context.filename);
    const refuse = (node, name, messageId) => {
      if (isGuarded(filename, messageId)) context.report({ node, messageId, data: { name } });
    };
    const refusedAt = new Set();
    const refuseDatabase = (node, name) => {
      if (refusedAt.has(node.range[0])) return;
      refusedAt.add(node.range[0]);
      refuse(node, name, 'browserDatabaseOutsideAdapter');
    };
    const refuseLibrary = (source, node) => {
      if (DATABASE_LIBRARY_PATTERN.test(source)) refuseDatabase(node.source, source);
    };
    const refuseOwnDatabase = (node) => {
      const { name } = node.callee;
      const isOpening = OPENS_ITS_OWN_DATABASE.has(name) && !isGivenStorage(node.arguments);
      if (isOpening) refuseDatabase(node.callee, name);
    };
    return {
      ...onEveryModuleSource(refuseLibrary),
      ImportExpression: (node) => refuseLibrary(node.source.value, node),
      CallExpression: refuseOwnDatabase,
      NewExpression: refuseOwnDatabase,
      TemplateElement(node) {
        if (DATABASE_NAMES.has(node.value.cooked)) refuseDatabase(node, node.value.cooked);
      },
      Identifier(node) {
        if (DATABASE_NAMES.has(node.name)) refuseDatabase(node, node.name);
        const messageId = MESSAGE_ID_BY_GLOBAL.get(node.name);
        if (messageId !== undefined && isStorageReference(node)) {
          refuse(node, node.name, messageId);
        }
      },
      Literal(node) {
        if (DATABASE_NAMES.has(node.value)) refuseDatabase(node, node.value);
        const { parent } = node;
        const isComputedRead =
          parent.type === 'MemberExpression' && parent.computed && parent.property === node;
        const messageId = MESSAGE_ID_BY_GLOBAL.get(node.value);
        if (messageId !== undefined && isComputedRead && isGlobalObject(parent.object)) {
          refuse(node, node.value, messageId);
        }
      },
    };
  },
};
