import { buildTableEntryFrame } from '@domain/table-entry.core';
import { buildSocketReply, type SocketReply } from '@api/realtime/socket.service';

export async function shakeHands(
  connectionId: string,
  code: string,
  token: string | null,
): Promise<SocketReply> {
  return await buildSocketReply({
    requestContext: { connectionId, routeKey: '$connect' },
    queryStringParameters: { code, ...(token === null ? {} : { token }) },
  });
}

export async function sendFrame(connectionId: string, body: string): Promise<SocketReply> {
  return await buildSocketReply({
    requestContext: { connectionId, routeKey: '$default' },
    body,
  });
}

export async function enterTable(
  connectionId: string,
  code: string,
  token: string | null,
): Promise<SocketReply> {
  return await sendFrame(connectionId, buildTableEntryFrame(code, token, null));
}

export async function disconnect(connectionId: string): Promise<SocketReply> {
  return await buildSocketReply({ requestContext: { connectionId, routeKey: '$disconnect' } });
}
