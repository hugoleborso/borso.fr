import { z } from 'zod';

const ITEMS_PER_CALL = 100;

// @FollowsBlueprint schema-table-and-input
export const fakeApprovalQuerySchema = z.object({ redirect_uri: z.string(), state: z.string() });
export const fakeAuthorizationHeaderSchema = z.object({ authorization: z.string() });
export const fakeSearchQuerySchema = z.object({ q: z.string() });

export const fakeTokenFormSchema = z.discriminatedUnion('grant_type', [
  z.object({ grant_type: z.literal('client_credentials') }),
  z.object({ grant_type: z.literal('authorization_code'), code: z.string() }),
  z.object({ grant_type: z.literal('refresh_token'), refresh_token: z.string() }),
]);
export type FakeTokenForm = z.output<typeof fakeTokenFormSchema>;

export const fakePlaylistCreationSchema = z.object({
  name: z.string().min(1),
  public: z.boolean(),
});
export const fakePlaylistRenameSchema = z.object({ name: z.string().min(1) });
export const fakePlaylistItemsSchema = z.object({
  uris: z.array(z.string().regex(/^spotify:track:[A-Za-z0-9]{22}$/)).max(ITEMS_PER_CALL),
});

export const fakeConnectionSchema = z.object({ status: z.enum(['none', 'connected', 'expired']) });
export type FakeConnectionStatus = z.output<typeof fakeConnectionSchema>['status'];
