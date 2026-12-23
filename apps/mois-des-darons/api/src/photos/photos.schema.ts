import { z } from 'zod';
import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { PHOTO_PURPOSES } from './photo.types';

const LONGEST_KEY = 256;

export const photoKeySchema = z.string().min(1).max(LONGEST_KEY);

// @FollowsBlueprint schema-input-only
export const photoUploadSchema = z
  .object({
    purpose: z.enum(PHOTO_PURPOSES),
    contentLength: z
      .number()
      .int()
      .min(INPUT_BOUNDS.photoBytes.minimum)
      .max(INPUT_BOUNDS.photoBytes.maximum),
  })
  .strict();
