import type { GameView } from '../games/games.types';
import { postToConnection } from './broadcast.adapter';
import { selectBroadcastMessage } from './broadcast-message.core';
import { resolveConnectionPoster } from './connection-poster.setup';
import { forgetConnection, listConnectionsForGame } from './realtime.repository';
import { addWideEventFields, countInWideEvent } from '../helpers/observability/wide-event.adapter';

// @FollowsBlueprint service-orchestration
export async function broadcastGame(gameId: string, game: GameView): Promise<void> {
  const poster = resolveConnectionPoster();
  if (poster === null) return;
  const connections = await listConnectionsForGame(gameId);
  countInWideEvent('broadcast.connections', connections.length);
  const message = selectBroadcastMessage(game);
  addWideEventFields({ 'broadcast.message': message.kind });
  await Promise.all(
    connections.map(async (connection) => {
      const delivery = await postToConnection(poster, connection.connectionId, message);
      if (delivery.isGone) await forgetConnection(connection.connectionId);
    }),
  );
}
