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

export const TEXT_TARGET_PREFIX = 'text=';
const CONTROL_SELECTOR =
  'button, a[href], label, summary, [role=button], [role=link], [role=tab], [role=option], [role=checkbox], [role=radio], [role=switch], [role=menuitem]';

export const FIRST_VISIBLE_SCRIPT = `const firstVisible = (target) => {
      if (!target.startsWith(${JSON.stringify(TEXT_TARGET_PREFIX)})) {
        return [...document.querySelectorAll(target)].find((element) => element.checkVisibility());
      }
      const name = target.slice(${TEXT_TARGET_PREFIX.length}).trim();
      const named = [...document.querySelectorAll('body *')].filter(
        (element) =>
          [element.getAttribute('aria-label'), element.textContent, element.innerText].some(
            (label) => label?.trim() === name,
          ) &&
          element.checkVisibility(),
      );
      const innermost = named.filter((element) => !named.some((other) => other !== element && element.contains(other)));
      const controls = innermost.map((element) => element.closest(${JSON.stringify(CONTROL_SELECTOR)}));
      return controls.find((control) => control !== null) ?? innermost[0];
    };`;

export const READ_PAGE_SCRIPT = `({
  innerWidth: window.innerWidth,
  maxTouchPoints: navigator.maxTouchPoints,
  isCoarsePointer: matchMedia('(pointer: coarse)').matches,
  dialogs: [...document.querySelectorAll('[role="dialog"], dialog[open]')].map((dialog) => dialog.innerText),
})`;
