import { z } from 'zod';

const DISCOVERABLE_CREDENTIAL = { residentKey: 'required', requireResidentKey: true } as const;

function describeAuthenticationResponse() {
  return z.object({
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
}

export type AuthenticationResponse = z.infer<ReturnType<typeof describeAuthenticationResponse>>;

const signedInAnswerSchema = z.object({ user: z.object({ id: z.string().min(1) }) });

// @FollowsBlueprint core-parse-untrusted
export function readAuthenticationResponse(value: unknown): AuthenticationResponse | null {
  const assertion = describeAuthenticationResponse().safeParse(value);
  return assertion.success ? assertion.data : null;
}

export function readSignedInPlayerId(answer: unknown): string | null {
  const signedIn = signedInAnswerSchema.safeParse(answer);
  return signedIn.success ? signedIn.data.user.id : null;
}

export function requireDiscoverableCredential<
  Options extends { readonly challenge: string; readonly authenticatorSelection?: object },
>(options: Options): Options & { authenticatorSelection: typeof DISCOVERABLE_CREDENTIAL } {
  return {
    ...options,
    authenticatorSelection: { ...options.authenticatorSelection, ...DISCOVERABLE_CREDENTIAL },
  };
}
