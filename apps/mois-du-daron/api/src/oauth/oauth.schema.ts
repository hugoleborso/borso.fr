import { z } from 'zod';

const CLIENT_NAME_MAX_LENGTH = 200;
const REDIRECT_URI_MAX_LENGTH = 2_000;
const REDIRECT_URIS_MAX_COUNT = 10;
const METADATA_LIST_MAX_COUNT = 10;
const METADATA_FIELD_MAX_LENGTH = 200;
const CLIENT_ID_MAX_LENGTH = 100;
const STATE_MAX_LENGTH = 1_000;
const SCOPE_MAX_LENGTH = 1_000;
const CODE_CHALLENGE_MAX_LENGTH = 200;
const OPAQUE_TOKEN_MAX_LENGTH = 200;
const CODE_VERIFIER_MIN_LENGTH = 43;
const CODE_VERIFIER_MAX_LENGTH = 128;
const CODE_VERIFIER_PATTERN = /^[A-Za-z0-9\-._~]+$/;
const OAUTH_QUERY_MAX_LENGTH = 8_000;

const metadataListSchema = z
  .array(z.string().max(METADATA_FIELD_MAX_LENGTH))
  .max(METADATA_LIST_MAX_COUNT)
  .optional();

// @FollowsBlueprint schema-input-only
export const clientRegistrationSchema = z.object({
  redirect_uris: z
    .array(z.string().min(1).max(REDIRECT_URI_MAX_LENGTH))
    .min(1)
    .max(REDIRECT_URIS_MAX_COUNT),
  client_name: z.string().trim().min(1).max(CLIENT_NAME_MAX_LENGTH).optional(),
  grant_types: metadataListSchema,
  response_types: metadataListSchema,
  token_endpoint_auth_method: z.string().max(METADATA_FIELD_MAX_LENGTH).optional(),
  scope: z.string().max(SCOPE_MAX_LENGTH).optional(),
});

export const authorizationQuerySchema = z.object({
  response_type: z.string().max(METADATA_FIELD_MAX_LENGTH).optional(),
  client_id: z.string().max(CLIENT_ID_MAX_LENGTH).optional(),
  redirect_uri: z.string().max(REDIRECT_URI_MAX_LENGTH).optional(),
  code_challenge: z.string().max(CODE_CHALLENGE_MAX_LENGTH).optional(),
  code_challenge_method: z.string().max(METADATA_FIELD_MAX_LENGTH).optional(),
  state: z.string().max(STATE_MAX_LENGTH).optional(),
  scope: z.string().max(SCOPE_MAX_LENGTH).optional(),
  resource: z.string().max(REDIRECT_URI_MAX_LENGTH).optional(),
});

export const consentQuerySchema = z.object({
  client_id: z.string().min(1).max(CLIENT_ID_MAX_LENGTH),
});

export const consentDecisionSchema = z
  .object({
    decision: z.enum(['allow', 'deny']),
    oauthQuery: z.string().min(1).max(OAUTH_QUERY_MAX_LENGTH),
  })
  .strict();

export const tokenRequestSchema = z.object({
  grant_type: z.string().max(METADATA_FIELD_MAX_LENGTH),
  client_id: z.string().max(CLIENT_ID_MAX_LENGTH).optional(),
  code: z.string().max(OPAQUE_TOKEN_MAX_LENGTH).optional(),
  redirect_uri: z.string().max(REDIRECT_URI_MAX_LENGTH).optional(),
  code_verifier: z
    .string()
    .min(CODE_VERIFIER_MIN_LENGTH)
    .max(CODE_VERIFIER_MAX_LENGTH)
    .regex(CODE_VERIFIER_PATTERN)
    .optional(),
  refresh_token: z.string().max(OPAQUE_TOKEN_MAX_LENGTH).optional(),
  scope: z.string().max(SCOPE_MAX_LENGTH).optional(),
  resource: z.string().max(REDIRECT_URI_MAX_LENGTH).optional(),
});

export const revocationRequestSchema = z.object({
  token: z.string().min(1).max(OPAQUE_TOKEN_MAX_LENGTH),
  token_type_hint: z.string().max(METADATA_FIELD_MAX_LENGTH).optional(),
  client_id: z.string().max(CLIENT_ID_MAX_LENGTH).optional(),
});

export type ClientRegistration = z.infer<typeof clientRegistrationSchema>;
export type ConsentDecisionInput = z.infer<typeof consentDecisionSchema>;
