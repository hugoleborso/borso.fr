import { serve } from '@hono/node-server';
import { createApp } from './app';

const DEFAULT_API_PORT = 3012;

const apiPort = Number(process.env.PORT ?? DEFAULT_API_PORT);

// @FollowsBlueprint api-dev-entrypoint
const app = createApp();

serve({ fetch: app.fetch, port: apiPort }, (info) => {
  console.log(`mois-du-daron api listening on http://localhost:${info.port}`);
});
