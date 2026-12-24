import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { requireOrganiser } from '../auth/auth.middleware';
import { presignInputSchema } from './media.schema';
import {
  MediaConfigError,
  MediaContentTypeError,
  presignRunnerPhotoUpload,
  answerInvalidInput,
} from './media.service';

// @FollowsBlueprint controller-guarded-router
const mediaRouter = new Hono()
  .use('*', requireOrganiser)
  .post('/presign', zValidator('json', presignInputSchema, answerInvalidInput), async (context) => {
    try {
      const presignedUpload = await presignRunnerPhotoUpload(context.req.valid('json'), new Date());
      return context.json({
        uploadUrl: presignedUpload.uploadUrl,
        objectKey: presignedUpload.objectKey,
        expiresAt: presignedUpload.expiresAt.toISOString(),
      });
    } catch (error) {
      if (error instanceof MediaConfigError) return context.json({ error: error.message }, 500);
      if (error instanceof MediaContentTypeError)
        return context.json({ error: 'content-type-unsupported' }, 400);
      throw error;
    }
  });

export { mediaRouter };
