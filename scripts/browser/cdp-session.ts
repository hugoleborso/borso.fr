import { type CdpReply, parseCdpReply } from './touch-tap.core';

const PHONE_TOUCH_POINTS = 5;

export type CdpSend = (method: string, params?: object) => Promise<unknown>;

export function pause(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export function openSession(socketUrl: string): Promise<WebSocket> {
  const socket = new WebSocket(socketUrl);
  return new Promise((resolve, reject) => {
    socket.addEventListener('open', () => {
      resolve(socket);
    });
    socket.addEventListener('error', () => {
      reject(new Error(`could not open ${socketUrl}`));
    });
  });
}

export function closeSession(socket: WebSocket): Promise<void> {
  return new Promise((resolve) => {
    socket.addEventListener('close', () => {
      resolve();
    });
    socket.close();
  });
}

export function createSender(socket: Pick<WebSocket, 'send' | 'addEventListener'>): CdpSend {
  let nextId = 0;
  const waiting = new Map<number, (reply: CdpReply) => void>();
  socket.addEventListener('message', (message) => {
    const reply = parseCdpReply(String(message.data));
    if (reply.id !== undefined) waiting.get(reply.id)?.(reply);
  });
  return async function send(method: string, params: object = {}): Promise<unknown> {
    nextId += 1;
    const id = nextId;
    const reply = await new Promise<CdpReply>((resolve) => {
      waiting.set(id, resolve);
      socket.send(JSON.stringify({ id, method, params }));
    });
    if (reply.error !== undefined) throw new Error(`${method}: ${reply.error.message}`);
    const thrown = reply.result?.exceptionDetails?.exception?.description;
    if (thrown !== undefined) throw new Error(thrown.split('\n')[0]);
    return reply.result?.result?.value;
  };
}

export async function emulateTouch(send: CdpSend): Promise<void> {
  await send('Page.bringToFront');
  await send('Emulation.setTouchEmulationEnabled', {
    enabled: true,
    maxTouchPoints: PHONE_TOUCH_POINTS,
  });
}

const PROBE_GLOBAL = '__touchProbe';

export const RESET_PROBE_SCRIPT = `window.${PROBE_GLOBAL}?.abort();
    window.${PROBE_GLOBAL} = new AbortController();`;

export const PROBE_SIGNAL = `window.${PROBE_GLOBAL}.signal`;

export const READ_PAGE_SCRIPT = `({
  innerWidth: window.innerWidth,
  maxTouchPoints: navigator.maxTouchPoints,
  isCoarsePointer: matchMedia('(pointer: coarse)').matches,
  dialogs: [...document.querySelectorAll('[role="dialog"], dialog[open]')].map((dialog) => dialog.innerText),
})`;
