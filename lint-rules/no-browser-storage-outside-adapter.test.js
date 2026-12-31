import { createRuleTester } from './rule-tester.js';
import rule from './no-browser-storage-outside-adapter.js';

const storeFile = 'apps/borsouvertures/site/src/state/appState.ts';
const appAdapterFile = 'apps/borsouvertures/site/src/lib/browser-storage.adapter.ts';
const sharedAdapterFile = 'packages/shared/persistence/browser/browser-storage.adapter.ts';
const databaseAdapterFile = 'packages/shared/persistence/browser/record-store.adapter.ts';
const testFile = 'apps/pragma/site/src/lib/session-marker.adapter.test.ts';
const apiFile = 'apps/pragma/api/src/songs/songs.service.ts';

function refusal(name, messageId = 'browserStorageOutsideAdapter') {
  return { messageId, data: { name } };
}

const DATABASE_REFUSAL = refusal('indexedDB', 'browserDatabaseOutsideAdapter');

// @FollowsBlueprint test-lint-rule
createRuleTester(storeFile, { jsx: false }).run('no-browser-storage-outside-adapter (site)', rule, {
  valid: [
    'const raw = deviceStorage.getItem("borsouvertures.v1");',
    'const area = settings.localStorage;',
    'const options = { localStorage: true };',
    'const name = "localStorage";',
    'type Area = typeof window.localStorage;',
    'const store = openRecordStore(readBrowserDatabase(), settings);',
    'const { indexedDB: factory } = settings;',
    'function open({ indexedDB: factory }) { return factory; }',
    'const factory = settings["indexedDB"];',
    'import { idbKey } from "./idb";',
    'const word = window["name"];',
  ],
  invalid: [
    { code: 'const request = indexedDB.open("notes", 1);', errors: [DATABASE_REFUSAL] },
    { code: 'const factory = globalThis.indexedDB;', errors: [DATABASE_REFUSAL] },
    { code: 'const factory = globalThis["indexedDB"];', errors: [DATABASE_REFUSAL] },
    { code: 'const { indexedDB: factory } = globalThis;', errors: [DATABASE_REFUSAL] },
    { code: 'const { indexedDB } = window;', errors: [DATABASE_REFUSAL] },
    ...['idb', 'idb-keyval', 'dexie', 'localforage'].map((library) => ({
      code: `import store from "${library}";`,
      errors: [refusal(library, 'browserDatabaseOutsideAdapter')],
    })),
    {
      code: 'const raw = localStorage.getItem("borsouvertures.v1");',
      errors: [refusal('localStorage')],
    },
    {
      code: 'const raw = window.localStorage.getItem("borsouvertures.v1");',
      errors: [refusal('localStorage')],
    },
    {
      code: 'const storage = globalThis.sessionStorage;',
      errors: [refusal('sessionStorage')],
    },
    {
      code: 'const storage = self.localStorage;',
      errors: [refusal('localStorage')],
    },
    {
      code: 'const persister = build({ storage: window.localStorage });',
      errors: [refusal('localStorage')],
    },
    {
      code: 'const persister = build({ localStorage });',
      errors: [refusal('localStorage')],
    },
  ],
});

createRuleTester(sharedAdapterFile, { jsx: false }).run(
  'no-browser-storage-outside-adapter (shared adapter)',
  rule,
  {
    valid: ['const value = window.localStorage.getItem(key);', 'sessionStorage.clear();'],
    invalid: [{ code: 'indexedDB.open("a", 1);', errors: [DATABASE_REFUSAL] }],
  },
);

createRuleTester(databaseAdapterFile, { jsx: false }).run(
  'no-browser-storage-outside-adapter (the database adapter)',
  rule,
  { valid: ['indexedDB.open("a", 1);'], invalid: [] },
);

createRuleTester(appAdapterFile, { jsx: false }).run(
  'no-browser-storage-outside-adapter (an app adapter of its own)',
  rule,
  {
    valid: [],
    invalid: [
      {
        code: 'const value = window.localStorage.getItem(key);',
        errors: [refusal('localStorage')],
      },
    ],
  },
);

createRuleTester(testFile, { jsx: false }).run('no-browser-storage-outside-adapter (test)', rule, {
  valid: ['localStorage.clear();'],
  invalid: [],
});

createRuleTester(apiFile, { jsx: false }).run('no-browser-storage-outside-adapter (api)', rule, {
  valid: ['const raw = localStorage.getItem(key);'],
  invalid: [],
});
