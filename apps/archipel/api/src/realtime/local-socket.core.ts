import { GONE_STATUS_CODE } from './socket-route.core';

export const OPEN_READY_STATE = 1;

export interface SendableSocket {
  readonly readyState: number;
  send(data: string): void;
}

export class LocalConnectionGoneError extends Error {
  readonly $metadata = { httpStatusCode: GONE_STATUS_CODE };
}

// @FollowsBlueprint core-decision-about-a-handle-the-caller-holds
export function sendToAcceptedSocket(socket: SendableSocket | undefined, data: string): void {
  if (socket?.readyState !== OPEN_READY_STATE) {
    throw new LocalConnectionGoneError('the connection is not accepted yet, or has closed');
  }
  socket.send(data);
}
