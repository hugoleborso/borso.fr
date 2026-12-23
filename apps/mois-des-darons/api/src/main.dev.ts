import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serve } from '@hono/node-server';
import { createApp } from './app';
import { LOCAL_PHOTOS_PATH, openLocalPhotoStore } from './photos/local-photo-store.adapter';
import { buildLocalPhotosRouter } from './photos/local-photos.controller';
import { usePhotoStore } from './photos/photo-store.setup';

const DEFAULT_API_PORT = 3012;
const LOCAL_PHOTOS_FOLDER = 'mois-des-darons-photos';

const apiPort = Number(process.env.PORT ?? DEFAULT_API_PORT);

// @FollowsBlueprint api-dev-entrypoint
const app = createApp();
const localPhotoStore = openLocalPhotoStore(join(tmpdir(), LOCAL_PHOTOS_FOLDER));
usePhotoStore(localPhotoStore);
app.route(LOCAL_PHOTOS_PATH, buildLocalPhotosRouter(localPhotoStore));

serve({ fetch: app.fetch, port: apiPort }, (info) => {
  console.log(`mois-des-darons api listening on http://localhost:${info.port}`);
});
