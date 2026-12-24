import { createRuleTester } from './rule-tester.js';
import rule from './scroll-marks-in-shared-pieces.js';

const ATOM = 'apps/pragma/site/src/components/atoms/ScrollList.tsx';
const MOLECULE = 'apps/pragma/site/src/components/molecules/Sheet.tsx';
const ORGANISM = 'apps/pragma/site/src/components/organisms/SongList.tsx';
const ROUTE = 'apps/pragma/site/src/routes/songs/SongsPage.tsx';
const EXCEPTION =
  '// eslint-disable-next-line borso/no-vertical-scroll-container -- the one list of this sheet';

// @FollowsBlueprint test-lint-rule
createRuleTester().run('scroll-marks-in-shared-pieces', rule, {
  valid: [
    { code: 'const list = <ul data-scrolls="list">{rows}</ul>;', filename: ATOM },
    { code: 'const field = <textarea data-scrolls="field" />;', filename: ATOM },
    {
      code: "const body = <div data-scrolls={isViewer ? 'text' : 'short-phone'}>{text}</div>;",
      filename: MOLECULE,
    },
    { code: 'const list = <ScrollList label="Songs">{rows}</ScrollList>;', filename: ORGANISM },
    { code: 'const strip = <ul data-scrolls-sideways>{rows}</ul>;', filename: ORGANISM },
    {
      code: '// eslint-disable-next-line borso/no-use-effect -- attaches the map\nconst a = 1;',
      filename: ORGANISM,
    },
    {
      code: `${EXCEPTION}\nconst list = <ul data-scrolls="page">{rows}</ul>;`,
      filename: ORGANISM,
      options: [{ unconvertedApps: ['pragma'] }],
    },
  ],
  invalid: [
    {
      code: 'const list = <ul data-scrolls="list">{rows}</ul>;',
      filename: ORGANISM,
      errors: [{ messageId: 'markOutsidePiece' }],
    },
    {
      code: 'const list = <ul data-scrolls="list">{rows}</ul>;',
      filename: ROUTE,
      options: [{ unconvertedApps: ['talos'] }],
      errors: [{ messageId: 'markOutsidePiece' }],
    },
    {
      code: 'const list = <ul data-scrolls="page">{rows}</ul>;',
      filename: ATOM,
      errors: [{ messageId: 'unknownKind' }],
    },
    {
      code: "const body = <div data-scrolls={isViewer ? 'text' : 'sheet'}>{text}</div>;",
      filename: MOLECULE,
      errors: [{ messageId: 'unknownKind' }],
    },
    {
      code: 'const list = <ul data-scrolls>{rows}</ul>;',
      filename: ATOM,
      errors: [{ messageId: 'unknownKind' }],
    },
    {
      code: 'const list = <ul data-scrolls={kind}>{rows}</ul>;',
      filename: ATOM,
      errors: [{ messageId: 'unknownKind' }],
    },
    {
      code: `${EXCEPTION}\nconst list = 1;`,
      filename: ATOM,
      errors: [{ messageId: 'exception' }],
    },
    {
      code: '/* eslint-disable borso/no-vertical-scroll-container -- the list */\nconst list = 1;',
      filename: ORGANISM,
      errors: [{ messageId: 'exception' }],
    },
  ],
});
