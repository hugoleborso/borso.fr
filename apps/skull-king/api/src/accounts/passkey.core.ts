import { z } from 'zod';

const DISCOVERABLE_CREDENTIAL = { residentKey: 'required', requireResidentKey: true } as const;

const authenticationResponseSchema = z.object({
  id: z.string().min(1),
  rawId: z.string().min(1),
  type: z.literal('public-key'),
  authenticatorAttachment: z.enum(['platform', 'cross-platform']).optional(),
  clientExtensionResults: z.object({}).default({}),
  response: z.object({
    clientDataJSON: z.string(),
    authenticatorData: z.string(),
    signature: z.string(),
    userHandle: z.string().optional(),
  }),
});

export type AuthenticationResponse = z.infer<typeof authenticationResponseSchema>;

// @FollowsBlueprint core-parse-untrusted
export function readAuthenticationResponse(value: unknown): AuthenticationResponse | null {
  const assertion = authenticationResponseSchema.safeParse(value);
  return assertion.success ? assertion.data : null;
}

export function requireDiscoverableCredential<
  Options extends { readonly challenge: string; readonly authenticatorSelection?: object },
>(options: Options): Options & { authenticatorSelection: typeof DISCOVERABLE_CREDENTIAL } {
  return {
    ...options,
    authenticatorSelection: { ...options.authenticatorSelection, ...DISCOVERABLE_CREDENTIAL },
  };
}
