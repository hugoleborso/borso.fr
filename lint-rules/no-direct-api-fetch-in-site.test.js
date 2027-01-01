import { createRuleTester } from './rule-tester.js';
import rule from './no-direct-api-fetch-in-site.js';

// @FollowsBlueprint test-lint-rule
createRuleTester().run('no-direct-api-fetch-in-site', rule, {
  valid: [
    'await api.api.runners.$get();',
    "await fetch(signed.uploadUrl, { method: 'PUT', body: file });",
    "await fetch('https://example.com/api/thing');",
    'await fetch(buildApiUrl(path));',
    'await fetch();',
    "import { createApiClient } from '@borso/shared/http/api-client';",
    "import type { InferResponseType } from 'hono/client';",
    "import { type hc, type InferResponseType } from 'hono/client';",
    "import { InferRequestType } from 'hono/client';",
    "import { hc } from 'elsewhere';",
    "export { hc } from 'elsewhere';",
    "export type { hc } from 'hono/client';",
    "export { type hc, InferRequestType } from 'hono/client';",
    "export type * from 'hono/client';",
    "await import('elsewhere');",
    'export const hc = 1;',
  ],
  invalid: [
    { code: "import { hc } from 'hono/client';", errors: [{ messageId: 'uncheckedClient' }] },
    {
      code: "import { hc as open, type InferResponseType } from 'hono/client';",
      errors: [{ messageId: 'uncheckedClient' }],
    },
    {
      code: "import * as client from 'hono/client';",
      errors: [{ messageId: 'uncheckedClient' }],
    },
    { code: "export { hc } from 'hono/client';", errors: [{ messageId: 'uncheckedClient' }] },
    {
      code: "export { hc as open } from 'hono/client';",
      errors: [{ messageId: 'uncheckedClient' }],
    },
    { code: "export * from 'hono/client';", errors: [{ messageId: 'uncheckedClient' }] },
    {
      code: "const { hc } = await import('hono/client');",
      errors: [{ messageId: 'uncheckedClient' }],
    },
    { code: "await fetch('/api/runners');", errors: [{ messageId: 'directFetch' }] },
    {
      code: 'await fetch("/api/runners", { method: "POST" });',
      errors: [{ messageId: 'directFetch' }],
    },
    { code: 'await fetch(`/api/runners/${runnerId}`);', errors: [{ messageId: 'directFetch' }] },
    { code: "await window.fetch('/api/punches');", errors: [{ messageId: 'directFetch' }] },
  ],
});
