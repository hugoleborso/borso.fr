import { serve } from '@hono/node-server';
import { createApp } from './app';

const DEFAULT_API_PORT = 3010;

const apiPort = Number(process.env.PORT ?? DEFAULT_API_PORT);

// @FollowsBlueprint api-dev-entrypoint
const app = createApp();

serve({ fetch: app.fetch, port: apiPort }, (info) => {
  console.log(`archipel api listening on http://localhost:${info.port}`);
});
