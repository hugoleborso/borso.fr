import { z } from 'zod';

const accountHandlingErrorSchema = z.object({ body: z.object({ code: z.string() }) });

// @FollowsBlueprint utils-pure-module
export function readAccountHandlingErrorCode(error: unknown): string | null {
  const refusal = accountHandlingErrorSchema.safeParse(error);
  return refusal.success ? refusal.data.body.code : null;
}

const oauthRefusalSchema = z.object({ body: z.object({ error: z.string() }) });

export function readOAuthRefusalCode(error: unknown): string | null {
  const refusal = oauthRefusalSchema.safeParse(error);
  return refusal.success ? refusal.data.body.error : null;
}
