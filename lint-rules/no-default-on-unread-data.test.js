import rule from './no-default-on-unread-data.js';
import { createRuleTester } from './rule-tester.js';

const ROUTE = '/repo/apps/pragma/site/src/routes/bars/BarsPage.tsx';
const messageId = 'defaultOnUnreadData';

// @FollowsBlueprint test-lint-rule
createRuleTester().run('no-default-on-unread-data', rule, {
  valid: [
    {
      name: 'a file that asks whether the read answered',
      code: 'const bars = useBarsList(); const outcome = selectReadOutcome([bars]); const rows = bars.data?.bars ?? [];',
      filename: ROUTE,
    },
    {
      name: 'a comparison of the data itself',
      code: 'const bars = useBarsList(); const rows = bars.data?.bars ?? []; const isRead = bars.data !== undefined;',
      filename: ROUTE,
    },
    {
      name: 'a missing value passed on',
      code: 'const bars = useBarsList(); const rows = bars.data?.bars ?? null; const more = bars.data ?? undefined;',
      filename: ROUTE,
    },
    {
      name: 'an empty text, which draws nothing and leaves a read by slug unsent',
      code: 'const edition = useCurrentEdition(); const slug = edition.data?.edition?.slug ?? "";',
      filename: ROUTE,
    },
    {
      name: 'a default on something that is not a read',
      code: 'const form = useForm(); const name = form.values?.name ?? "";',
      filename: ROUTE,
    },
    {
      name: 'a query module, which has no sentence to say',
      code: 'const bars = useBarsList(); const rows = bars.data?.bars ?? [];',
      filename: '/repo/apps/pragma/site/src/lib/queries/bars.queries.ts',
    },
    {
      name: 'a component that never reads',
      code: 'const bars = useBarsList(); const rows = bars.data?.bars ?? [];',
      filename: '/repo/apps/pragma/site/src/components/molecules/Bars.tsx',
    },
  ],
  invalid: [
    {
      name: 'an empty list nobody read',
      code: 'const bars = useBarsList(); const rows = bars.data?.bars ?? [];',
      filename: ROUTE,
      errors: [{ messageId, data: { read: 'bars' } }],
    },
    {
      name: 'a zero counted from data nobody read',
      code: 'const bars = useBarsList(); const count = bars.data?.bars.length ?? 0;',
      filename: ROUTE,
      errors: [{ messageId }],
    },
    {
      name: 'a default around a find',
      code: 'const members = useMembersList(); const name = members.data?.members.find(isOwner)?.name ?? t("none");',
      filename: ROUTE,
      errors: [{ messageId }],
    },
    {
      name: 'a read made in place',
      code: 'const rows = useBarsList().data?.bars ?? [];',
      filename: ROUTE,
      errors: [{ messageId }],
    },
    {
      name: 'a property or a key that has the name of the read',
      code: 'const bars = useBarsList(); const rows = bars.data?.bars ?? []; send({ bars: other.bars });',
      filename: ROUTE,
      errors: [{ messageId }],
    },
    {
      name: 'another part of the query, which says nothing about the read',
      code: 'const bars = useBarsList(); const rows = bars.data?.bars ?? []; bars.data.bars.sort();',
      filename: ROUTE,
      errors: [{ messageId }],
    },
  ],
});
