import path from 'node:path';
import rule from './api-slice-adds-wide-event-fields.js';
import { createRuleTester } from './rule-tester.js';

const repositoryRoot = path.resolve(import.meta.dirname, '..');
const filePath = (relativePath) => path.join(repositoryRoot, relativePath);

const service = filePath('apps/pragma/api/src/songs/songs.service.ts');
const controllerWithoutService = filePath('apps/archipel/api/src/config/config.controller.ts');
const controllerWithService = filePath('apps/pragma/api/src/songs/songs.controller.ts');
const controllerOfAnUnwrittenSlice = filePath(
  'apps/pragma/api/src/imaginary/imaginary.controller.ts',
);

const silentFunction = 'export async function removeSong(id) { return await deleteSong(id); }';

// @FollowsBlueprint test-lint-rule
createRuleTester(service, { jsx: false }).run('api-slice-adds-wide-event-fields', rule, {
  valid: [
    "export async function removeSong(id) { addWideEventFields({ 'song.id': id }); }",
    "export async function listSongs() { countInWideEvent('song.pages', 1); }",
    "function record(id) { addWideEventFields({ 'song.id': id }); } export function run() {}",
    "export { listSongs } from './songs.repository';",
    'export const PAGE_SIZE = 20;',
    { code: silentFunction, filename: controllerWithService },
    { code: silentFunction, filename: filePath('apps/pragma/api/src/songs/songs.repository.ts') },
    { code: silentFunction, filename: filePath('apps/pragma/api/src/__test/seed.service.ts') },
    { code: silentFunction, filename: filePath('packages/shared/songs/songs.service.ts') },
  ],
  invalid: [
    { code: silentFunction, errors: [{ messageId: 'sliceAddsNoField' }] },
    {
      code: `const LIMIT = 2; ${silentFunction} export function other() {}`,
      errors: [{ messageId: 'sliceAddsNoField', column: 17 }],
    },
    {
      code: `import { addWideEventFields } from './wide-event.adapter'; ${silentFunction}`,
      errors: [{ messageId: 'sliceAddsNoField' }],
    },
    {
      code: 'export function buildConfigRouter() { return new Hono(); }',
      filename: controllerWithoutService,
      errors: [{ messageId: 'sliceAddsNoField' }],
    },
    {
      code: silentFunction,
      filename: controllerOfAnUnwrittenSlice,
      errors: [{ messageId: 'sliceAddsNoField' }],
    },
  ],
});
