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
    'const store = openRecordStore(settings);',
    'import { startOfflineExecutor } from "@tanstack/offline-transactions";',
    'const executor = startOfflineExecutor({ collections, storage });',
    'const module = import("./idb");',
    'import { idbKey } from "./idb";',
    'const word = window["name"];',
  ],
  invalid: [
    { code: 'const request = indexedDB.open("notes", 1);', errors: [DATABASE_REFUSAL] },
    { code: 'const factory = globalThis.indexedDB;', errors: [DATABASE_REFUSAL] },
    { code: 'const factory = globalThis["indexedDB"];', errors: [DATABASE_REFUSAL] },
    { code: 'const { indexedDB: factory } = globalThis;', errors: [DATABASE_REFUSAL] },
    { code: 'const { indexedDB } = window;', errors: [DATABASE_REFUSAL] },
    { code: 'const { indexedDB: factory } = settings;', errors: [DATABASE_REFUSAL] },
    { code: 'const factory = (window as any).indexedDB;', errors: [DATABASE_REFUSAL] },
    { code: 'const factory = window!.indexedDB;', errors: [DATABASE_REFUSAL] },
    { code: 'const factory = window?.indexedDB;', errors: [DATABASE_REFUSAL] },
    { code: 'const host = globalThis; host.indexedDB;', errors: [DATABASE_REFUSAL] },
    { code: 'const factory = Reflect.get(globalThis, "indexedDB");', errors: [DATABASE_REFUSAL] },
    { code: 'const factory = globalThis[`indexedDB`];', errors: [DATABASE_REFUSAL] },
    {
      code: 'import { IndexedDBAdapter } from "@tanstack/offline-transactions";',
      errors: [refusal('IndexedDBAdapter', 'browserDatabaseOutsideAdapter')],
    },
    {
      code: 'const storage = new library.IndexedDBAdapter();',
      errors: [refusal('IndexedDBAdapter', 'browserDatabaseOutsideAdapter')],
    },
    ...['startOfflineExecutor({ collections })', 'startOfflineExecutor(settings)'].map((call) => ({
      code: `const executor = ${call};`,
      errors: [refusal('startOfflineExecutor', 'browserDatabaseOutsideAdapter')],
    })),
    {
      code: 'const executor = new OfflineExecutor({ ...settings });',
      errors: [refusal('OfflineExecutor', 'browserDatabaseOutsideAdapter')],
    },
    {
      code: 'const library = await import("idb");',
      errors: [refusal('idb', 'browserDatabaseOutsideAdapter')],
    },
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
  valid: ['localStorage.clear();', 'vi.stubGlobal("indexedDB", undefined);'],
  invalid: [],
});

createRuleTester(apiFile, { jsx: false }).run('no-browser-storage-outside-adapter (api)', rule, {
  valid: ['const raw = localStorage.getItem(key);'],
  invalid: [],
});

for (const file of [
  'apps/skull-king/domain/scores.core.ts',
  'apps/talos/site/public/sw.js',
  'packages/shared/persistence/browser/kept-scores.adapter.ts',
]) {
  createRuleTester(file, { jsx: false }).run(`no-browser-storage-outside-adapter (${file})`, rule, {
    valid: ['const store = openRecordStore(settings);'],
    invalid: [{ code: 'indexedDB.open("a", 1);', errors: [DATABASE_REFUSAL] }],
  });
}
