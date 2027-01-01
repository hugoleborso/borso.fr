import type { IncomingMessage } from 'node:http';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  forgetRecordedAccountEmails,
  listRecordedAccountEmails,
  refuseNextAccountEmails,
} from '@borso/shared/account-handling/recorded-account-email';
import { createApp } from './app';
import { useConnectionPoster } from '@borso/shared/realtime/connection-poster';
import { sendToAcceptedSocket } from '@borso/shared/realtime/local-socket';
import { buildSocketReply } from './realtime/socket.service';
import type { SocketEvent } from './realtime/socket-route.core';

const DEFAULT_API_PORT = 3010;
const DEFAULT_SOCKET_PORT = 3011;
const LOCAL_SITE_PORT = 5181;
const ACCEPTED_STATUS = 200;
const INTEGRATION_FAILURE_STATUS = 502;

const apiPort = Number(process.env.PORT ?? DEFAULT_API_PORT);
const socketPort = Number(process.env.SOCKET_PORT ?? DEFAULT_SOCKET_PORT);

const connectionIds = new WeakMap<IncomingMessage, string>();
const acceptedSockets = new Map<string, WebSocket>();

useConnectionPoster({
  postToConnection: async ({ ConnectionId, Data }) => {
    sendToAcceptedSocket(acceptedSockets.get(ConnectionId), Data);
    return await Promise.resolve({});
  },
});

async function answerSocketEvent(event: SocketEvent): Promise<number> {
  try {
    const reply = await buildSocketReply(event);
    return reply.statusCode;
  } catch (error) {
    console.error('archipel socket event failed', error);
    return INTEGRATION_FAILURE_STATUS;
  }
}

const socketServer = new WebSocketServer({
  port: socketPort,
  verifyClient: ({ req: request }, answerHandshake) => {
    const query = new URL(request.url ?? '/', `http://localhost:${socketPort}`).searchParams;
    const connectionId = crypto.randomUUID();
    connectionIds.set(request, connectionId);
    void answerSocketEvent({
      requestContext: { connectionId, routeKey: '$connect' },
      queryStringParameters: Object.fromEntries(query),
    }).then((statusCode) => {
      answerHandshake(statusCode === ACCEPTED_STATUS, statusCode);
    });
  },
});

socketServer.on('connection', (socket, request) => {
  const connectionId = connectionIds.get(request);
  if (connectionId === undefined) throw new Error('a socket opened without its $connect');
  acceptedSockets.set(connectionId, socket);

  socket.on('message', (frame: Buffer) => {
    void answerSocketEvent({
      requestContext: { connectionId, routeKey: '$default' },
      body: frame.toString(),
    });
  });

  socket.on('close', () => {
    acceptedSockets.delete(connectionId);
    void answerSocketEvent({ requestContext: { connectionId, routeKey: '$disconnect' } });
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
