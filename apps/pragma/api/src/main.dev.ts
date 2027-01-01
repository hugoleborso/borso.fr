import { serve } from '@hono/node-server';
import { type WebSocket, WebSocketServer } from 'ws';
import { buildFakeSpotifyEnvironment } from './__test/fake-spotify.core';
import { createApp } from './app';
import { useConnectionPoster } from '@borso/shared/realtime/connection-poster';
import { sendToAcceptedSocket } from '@borso/shared/realtime/local-socket';
import { isSocketReplyAccepted } from './realtime/local-socket.core';
import { buildSocketReply } from './realtime/realtime.service';

const DEFAULT_API_PORT = 3008;
const DEFAULT_SOCKET_PORT = 3004;
const REFUSED_CLOSE_CODE = 4401;

const apiPort = Number(process.env.PORT ?? DEFAULT_API_PORT);
const socketPort = Number(process.env.SOCKET_PORT ?? DEFAULT_SOCKET_PORT);

const socketsByConnectionId = new Map<string, WebSocket>();

useConnectionPoster({
  postToConnection: async ({ ConnectionId, Data }) => {
    sendToAcceptedSocket(socketsByConnectionId.get(ConnectionId), Data);
    return await Promise.resolve({});
  },
});

const socketServer = new WebSocketServer({ port: socketPort });

socketServer.on('connection', (socket, request) => {
  const query = new URL(request.url ?? '/', `http://localhost:${socketPort}`).searchParams;
  const connectionId = crypto.randomUUID();
  socketsByConnectionId.set(connectionId, socket);

  const connected = buildSocketReply({
    requestContext: { connectionId, routeKey: '$connect' },
    queryStringParameters: Object.fromEntries(query),
  }).then((reply) => {
    const isAccepted = isSocketReplyAccepted(reply);
    if (!isAccepted) socket.close(REFUSED_CLOSE_CODE);
  });

  socket.on('close', () => {
    socketsByConnectionId.delete(connectionId);
    void connected.then(async () => {
      await buildSocketReply({ requestContext: { connectionId, routeKey: '$disconnect' } });
    });
  });
});

process.env.WEBSOCKET_CLIENT_URL = `ws://localhost:${socketPort}`;

if (process.env.SPOTIFY_CREDENTIALS === undefined) {
  Object.assign(process.env, buildFakeSpotifyEnvironment(`http://localhost:${apiPort}`));
}

// @FollowsBlueprint api-dev-entrypoint
const app = createApp();

serve({ fetch: app.fetch, port: apiPort }, (info) => {
  console.log(`pragma api listening on http://localhost:${info.port}`);
  console.log(`pragma socket listening on ws://localhost:${socketPort}`);
});
