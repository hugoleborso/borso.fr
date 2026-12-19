import { z } from 'zod';

const webauthnResponseSchema = z.looseObject({ id: z.string().min(1), rawId: z.string().min(1) });

// @FollowsBlueprint core-parse-untrusted
export function isWebauthnResponse(value: unknown): value is { id: string; rawId: string } {
  return webauthnResponseSchema.safeParse(value).success;
}

export function readCredentialIdOfResponse(value: unknown): string | null {
  const response = webauthnResponseSchema.safeParse(value);
  return response.success ? response.data.id : null;
}
