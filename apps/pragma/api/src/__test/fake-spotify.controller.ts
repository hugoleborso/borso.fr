import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import {
  fakeApprovalQuerySchema,
  fakeAuthorizationHeaderSchema,
  fakeSearchQuerySchema,
  fakeConnectionSchema,
  fakePlaylistCreationSchema,
  fakePlaylistItemsSchema,
  fakePlaylistRenameSchema,
  fakeTokenFormSchema,
} from './fake-spotify.schema';
import {
  addFakePlaylist,
  answerFakeProfile,
  answerFakeSearch,
  answerFakeToken,
  changeFakePlaylist,
  type FakeAnswer,
  listFakePlaylists,
  findApprovalPage,
  setFakeConnection,
} from './fake-spotify.service';

const requireAuthorization = zValidator('header', fakeAuthorizationHeaderSchema);

function respond({ status, body }: FakeAnswer): Response {
  return body === null ? new Response(null, { status }) : Response.json(body, { status });
}

/**
 * @FollowsBlueprint controller-dispatch
 * @DependsOnExternal spotify
 */
export function buildFakeSpotifyRouter() {
  return new Hono()
    .get('/authorize', zValidator('query', fakeApprovalQuerySchema), (context) => {
      const { redirect_uri: redirectUri, state } = context.req.valid('query');
      const page = findApprovalPage({ redirectUri, state });
      if (page === null) return context.text('INVALID_CLIENT: Invalid redirect URI', 400);
      return context.html(page);
    })
    .post('/api/token', zValidator('form', fakeTokenFormSchema), (context) =>
      respond(answerFakeToken(context.req.valid('form'))),
    )
    .get('/v1/me', requireAuthorization, (context) =>
      respond(answerFakeProfile(context.req.valid('header').authorization)),
    )
    .get(
      '/v1/search',
      requireAuthorization,
      zValidator('query', fakeSearchQuerySchema),
      (context) =>
        respond(
          answerFakeSearch(context.req.valid('header').authorization, context.req.valid('query').q),
        ),
    )
    .post(
      '/v1/me/playlists',
      requireAuthorization,
      zValidator('json', fakePlaylistCreationSchema),
      (context) => {
        const { name, public: isPublic } = context.req.valid('json');
        const { authorization } = context.req.valid('header');
        return respond(addFakePlaylist(authorization, { name, isPublic }));
      },
    )
    .put(
      '/v1/playlists/:id',
      requireAuthorization,
      zValidator('json', fakePlaylistRenameSchema),
      (context) => {
        const { name } = context.req.valid('json');
        const { authorization } = context.req.valid('header');
        const edit = { kind: 'rename', name } as const;
        return respond(changeFakePlaylist(authorization, context.req.param('id'), edit));
      },
    )
    .put(
      '/v1/playlists/:id/items',
      requireAuthorization,
      zValidator('json', fakePlaylistItemsSchema),
      (context) => {
        const { uris } = context.req.valid('json');
        const { authorization } = context.req.valid('header');
        const edit = { kind: 'replace', uris } as const;
        return respond(changeFakePlaylist(authorization, context.req.param('id'), edit));
      },
    )
    .post(
      '/v1/playlists/:id/items',
      requireAuthorization,
      zValidator('json', fakePlaylistItemsSchema),
      (context) => {
        const { uris } = context.req.valid('json');
        const { authorization } = context.req.valid('header');
        const edit = { kind: 'add', uris } as const;
        return respond(changeFakePlaylist(authorization, context.req.param('id'), edit));
      },
    )
    .get('/playlists', (context) => context.json({ playlists: listFakePlaylists() }))
    .post('/connection', zValidator('json', fakeConnectionSchema), async (context) => {
      const { status } = context.req.valid('json');
      await setFakeConnection(status, new Date());
      return context.json({ status });
    });
}
