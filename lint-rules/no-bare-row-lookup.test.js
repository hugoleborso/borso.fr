import rule from './no-bare-row-lookup.js';
import { createRuleTester } from './rule-tester.js';

const CORE = '/repo/apps/pragma/site/src/routes/bars/bars-page.core.ts';
const errors = [{ messageId: 'bareRowLookup' }];

// @FollowsBlueprint test-lint-rule
createRuleTester().run('no-bare-row-lookup', rule, {
  valid: [
    {
      name: 'a lookup that tells unread from gone',
      code: 'const song = findRow(songsById, entry.songId);',
      filename: CORE,
    },
    {
      name: 'an index of something no read returns',
      code: 'const note = notesByPair[key]; const clip = clipById.get(id);',
      filename: CORE,
    },
    { name: 'an index being filled', code: 'songsById[song.id] = song;', filename: CORE },
    {
      name: 'a search that is not by id',
      code: 'const chief = members.find((member) => member.isChief); const old = members.find((member) => member.age === 40);',
      filename: CORE,
    },
    { name: 'a named test', code: 'members.find(isOwner);', filename: CORE },
    {
      name: 'a query module, which has no sentence to say',
      code: 'const song = songsById[id];',
      filename: '/repo/apps/pragma/site/src/lib/queries/songs.queries.ts',
    },
    {
      name: 'a test',
      code: 'const song = songsById[id];',
      filename: '/repo/apps/pragma/site/src/routes/bars/bars-page.core.test.ts',
    },
  ],
  invalid: [
    { name: 'an index', code: 'const song = songsById[entry.songId];', filename: CORE, errors },
    {
      name: 'an index that may be missing, on a property',
      code: 'const title = input.songsById?.[entry.songId]?.title;',
      filename: CORE,
      errors,
    },
    { name: 'a map', code: 'const member = membersById.get(id);', filename: CORE, errors },
    {
      name: 'a list searched by id',
      code: 'const owner = owners.find((candidate) => candidate.id === ownerId);',
      filename: CORE,
      errors,
    },
    {
      name: 'a list that may be missing, searched the other way round',
      code: 'const owner = query.data?.members.find((candidate) => ownerId === candidate.id);',
      filename: CORE,
      errors,
    },
  ],
});
