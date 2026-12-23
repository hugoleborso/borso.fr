import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { getMemberId, requireMember } from '../accounts/member-session.middleware';
import { photoUploadSchema } from './photos.schema';
import {
  mintPhotoUpload,
  mintPortraitAddress,
  readRequestNow,
  refuseInvalidInput,
} from './photos.service';

const FOUND = 302;
const PORTRAIT_CACHE_CONTROL = 'private, max-age=60';

// @FollowsBlueprint controller-dispatch
export function buildPhotosRouter() {
  return new Hono()
    .use('*', requireMember)
    .post('/sign', zValidator('json', photoUploadSchema, refuseInvalidInput), async (context) => {
      const upload = await mintPhotoUpload({
        ...context.req.valid('json'),
        memberId: getMemberId(context),
        now: readRequestNow(context),
      });
      return context.json(upload);
    });
}

// @FollowsBlueprint controller-dispatch
export function buildPortraitsRouter() {
  return new Hono().get('/:id/photo', requireMember, async (context) => {
    const address = await mintPortraitAddress(context.req.param('id'));
    context.header('cache-control', PORTRAIT_CACHE_CONTROL);
    return context.redirect(address, FOUND);
  });
}
