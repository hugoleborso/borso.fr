import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  forgetRecordedAccountEmails,
  listRecordedAccountEmails,
  refuseNextAccountEmails,
} from './accounts/recorded-account-email.adapter';
import { createApp } from './app';
import { useConnectionPoster } from './realtime/connection-poster.setup';
import { sendWhenOpen } from './realtime/local-socket.core';
import { buildSocketReply } from './realtime/socket.service';

const DEFAULT_API_PORT = 3010;
const DEFAULT_SOCKET_PORT = 3011;
const LOCAL_SITE_PORT = 5181;

const apiPort = Number(process.env.PORT ?? DEFAULT_API_PORT);
const socketPort = Number(process.env.SOCKET_PORT ?? DEFAULT_SOCKET_PORT);

const socketsByConnectionId = new Map<string, WebSocket>();

useConnectionPoster({
  postToConnection: ({ ConnectionId, Data }) => {
    sendWhenOpen(socketsByConnectionId.get(ConnectionId), Data);
    return Promise.resolve(undefined);
  },
});

const socketServer = new WebSocketServer({ port: socketPort });

socketServer.on('connection', (socket, request) => {
  const query = new URL(request.url ?? '/', `http://localhost:${socketPort}`).searchParams;
  const connectionId = crypto.randomUUID();
  socketsByConnectionId.set(connectionId, socket);
  const opened = buildSocketReply({
    requestContext: { connectionId, routeKey: '$connect' },
    queryStringParameters: Object.fromEntries(query),
  });

  socket.on('close', () => {
    socketsByConnectionId.delete(connectionId);
    void opened.then(
      async () =>
        await buildSocketReply({ requestContext: { connectionId, routeKey: '$disconnect' } }),
    );
  });
});

process.env.WEBSOCKET_CLIENT_URL = `ws://localhost:${socketPort}`;
process.env.WEBAUTHN_RELYING_PARTY_ID ??= 'localhost';
process.env.WEBAUTHN_ORIGIN ??= `http://localhost:${LOCAL_SITE_PORT}`;

// @FollowsBlueprint api-dev-entrypoint
const RECORDED_ACCOUNT_EMAILS_PATH = '/api/dev/account-emails';
const ACCOUNT_EMAIL_REFUSAL_PATH = '/api/dev/account-emails/refusal';

const app = new Hono()
  .get(RECORDED_ACCOUNT_EMAILS_PATH, (context) => context.json(listRecordedAccountEmails()))
  .post(ACCOUNT_EMAIL_REFUSAL_PATH, (context) => {
    refuseNextAccountEmails();
    return context.json({ isRefusing: true });
  })
  .delete(ACCOUNT_EMAIL_REFUSAL_PATH, (context) => {
    forgetRecordedAccountEmails();
    return context.json({ isRefusing: false });
  })
  .route('/', createApp());

serve({ fetch: app.fetch, port: apiPort }, (info) => {
  console.log(`archipel api listening on http://localhost:${info.port}`);
  console.log(`archipel socket listening on ws://localhost:${socketPort}`);
});
