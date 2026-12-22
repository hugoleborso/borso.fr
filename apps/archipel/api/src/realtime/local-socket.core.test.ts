import { describe, expect, it, vi } from 'vitest';
import { postToConnection } from './broadcast.adapter';
import { OPEN_READY_STATE, type SendableSocket, sendToAcceptedSocket } from './local-socket.core';

async function postThrough(socket: SendableSocket | undefined) {
  return await postToConnection(
    {
      postToConnection: async ({ Data }) => {
        sendToAcceptedSocket(socket, Data);
        return await Promise.resolve({});
      },
    },
    'phone',
    'hello',
  );
}

// @FollowsBlueprint test-pure-unit
describe('sendToAcceptedSocket', () => {
  it('sends through a socket that is open', async () => {
    const send = vi.fn();
    expect(await postThrough({ readyState: OPEN_READY_STATE, send })).toStrictEqual({
      isGone: false,
    });
    expect(send).toHaveBeenCalledWith('"hello"');
  });

  it('answers gone through a socket that is closing, as API Gateway does', async () => {
    const send = vi.fn();
    expect(await postThrough({ readyState: OPEN_READY_STATE + 1, send })).toStrictEqual({
      isGone: true,
    });
    expect(send).not.toHaveBeenCalled();
  });

  it('answers gone for a connection whose handshake is not accepted yet, as API Gateway does', async () => {
    expect(await postThrough(undefined)).toStrictEqual({ isGone: true });
  });

  it('says why the post failed', () => {
    expect(() => {
      sendToAcceptedSocket(undefined, 'hello');
    }).toThrow('the connection is not accepted yet, or has closed');
  });
});
