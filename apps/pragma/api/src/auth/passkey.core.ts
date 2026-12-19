import { z } from 'zod';

const webauthnResponseSchema = z.looseObject({ id: z.string().min(1), rawId: z.string().min(1) });

const passkeyAuthenticationResponseSchema = z.looseObject({
  id: z.string().min(1),
  rawId: z.string().min(1),
  type: z.literal('public-key'),
  response: z.looseObject({
    clientDataJSON: z.string().min(1),
    authenticatorData: z.string().min(1),
    signature: z.string().min(1),
  }),
  clientExtensionResults: z.looseObject({}),
});

export type PasskeyAuthenticationResponse = z.infer<typeof passkeyAuthenticationResponseSchema>;

// @FollowsBlueprint core-parse-untrusted
export function readPasskeyAuthenticationResponse(
  value: unknown,
): PasskeyAuthenticationResponse | null {
  const response = passkeyAuthenticationResponseSchema.safeParse(value);
  return response.success ? response.data : null;
}

export function readCredentialIdOfResponse(value: unknown): string | null {
  const response = webauthnResponseSchema.safeParse(value);
  return response.success ? response.data.id : null;
}
