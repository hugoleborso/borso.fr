import { Hono } from 'hono';
import { type LocalPhotoStore, PHOTO_CONTENT_TYPE } from './photo.types';

const FORBIDDEN = 403;
const NOT_FOUND = 404;

// @FollowsBlueprint controller-dispatch
export function buildLocalPhotosRouter(store: LocalPhotoStore) {
  return new Hono()
    .put('/:objectKey{.+}', async (context) => {
      const outcome = await store.write({
        objectKey: context.req.param('objectKey'),
        // eslint-disable-next-line borso/request-schema-in-schema-file -- isUploadAsSigned compares this one length with the bytes received
        signedLength: Number(context.req.query('length')),
        contentType: context.req.header('content-type'),
        bytes: new Uint8Array(await context.req.arrayBuffer()),
      });
      return outcome === 'stored' ? context.body(null) : context.body(null, FORBIDDEN);
    })
    .get('/:objectKey{.+}', async (context) => {
      const bytes = await store.read(context.req.param('objectKey'));
      if (bytes === null) return context.body(null, NOT_FOUND);
      return context.body(bytes, { headers: { 'content-type': PHOTO_CONTENT_TYPE } });
    });
}
