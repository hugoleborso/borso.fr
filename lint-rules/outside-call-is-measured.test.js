import rule from './outside-call-is-measured.js';
import { createRuleTester } from './rule-tester.js';

const errors = [{ messageId: 'callNotMeasured' }];

// @FollowsBlueprint test-lint-rule
createRuleTester('apps/talos/api/src/push/push.adapter.ts', { jsx: false }).run(
  'outside-call-is-measured',
  rule,
  {
    valid: [
      "await measureOutboundCall('s3', async () => await client.send(new PutObjectCommand(input)));",
      "await measureOutboundRead('s3', async () => await client.send(new HeadObjectCommand(input)));",
      "const fetcher = options.fetcher ?? fetch; await measureOutboundRead('deezer', async () => await fetcher(url));",
      'serve({ fetch: app.fetch });',
      'socket.send(data); socket.send(); send(new Message());',
    ],
    invalid: [
      { code: 'await client.send(new PutObjectCommand(input));', errors },
      {
        code: "await measureOutboundCall('s3', put); await client.send(new PutObjectCommand(input));",
        errors,
      },
      { code: "await fetch(url, { method: 'POST' });", errors },
      { code: 'const fetcher = options.fetcher ?? fetch; await fetcher(url);', errors },
    ],
  },
);
