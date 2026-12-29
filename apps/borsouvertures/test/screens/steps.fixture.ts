import type { StoredGames } from './games.fixture';

export const run = (script: string): { readonly run: string } => ({ run: script });

export function seedGames({ games, analyses }: StoredGames): { readonly run: string } {
  return run(`(async () => {
    const put = (database, storeName, rows) => new Promise((resolve, reject) => {
      const request = indexedDB.open(database, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(storeName, { keyPath: 'id' });
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const transaction = request.result.transaction(storeName, 'readwrite');
        rows.forEach((row) => transaction.objectStore(storeName).put(row));
        transaction.oncomplete = () => { request.result.close(); resolve(); };
      };
    });
    await put('borsouvertures-games', 'played-game', ${JSON.stringify(games)});
    await put('borsouvertures-game-analyses', 'game-analysis', ${JSON.stringify(analyses)});
    const link = document.createElement('a');
    link.href = '/';
    link.id = 'walk-reload';
    link.textContent = 'reload';
    link.style = 'position:fixed;top:0;left:0;z-index:99';
    document.body.append(link);
  })()`);
}

export function answerFetch(pattern: string, response: string): { readonly run: string } {
  return run(`(() => {
    const ask = window.fetch.bind(window);
    window.fetch = (input, init) =>
      new RegExp(${JSON.stringify(pattern)}).test(String(input?.url ?? input))
        ? (${response})
        : ask(input, init);
  })()`);
}

export const NEVER = 'new Promise(() => {})';
export const answered = (status: number, body: unknown): string =>
  `Promise.resolve(new Response(${JSON.stringify(typeof body === 'string' ? body : JSON.stringify(body))}, { status: ${String(status)} }))`;
export const STALLED = `new Promise((_resolve, reject) =>
  init?.signal?.addEventListener('abort', () => reject(new DOMException('', 'AbortError'))))`;
export const UNREACHABLE = "Promise.reject(new TypeError('unreachable'))";

export function fakeEngine(script: string): { readonly run: string } {
  return run(`window.Worker = class extends EventTarget {
    postMessage(command) { ${script} }
    terminate() {}
  }`);
}

export const COUNTED_UUIDS = run(`(() => {
  let count = 0;
  crypto.randomUUID = () => '00000000-0000-4000-8000-' + String(++count).padStart(12, '0');
})()`);

const FIBERS = `
  const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
  const findProps = (wanted) => {
    const root = document.getElementById('root');
    const key = Object.keys(root).find((name) => name.startsWith('__reactContainer'));
    const stack = [root[key].stateNode.current];
    while (stack.length > 0) {
      const fiber = stack.pop();
      if (fiber.memoizedProps && wanted(fiber.memoizedProps)) return fiber.memoizedProps;
      if (fiber.sibling) stack.push(fiber.sibling);
      if (fiber.child) stack.push(fiber.child);
    }
    return null;
  };
  const press = (label) => {
    const found = [...document.querySelectorAll('button')].find((button) =>
      !button.disabled && !button.closest('[inert]') && button.textContent.trim() === label);
    found?.click();
    return found !== undefined;
  };
  const isShown = (label) => [...document.querySelectorAll('button')].some(
    (button) => button.textContent.trim() === label);
`;

export function playThrough(until: string, isAnswering: boolean): { readonly run: string } {
  return run(`(async () => {
    ${FIBERS}
    for (let turn = 0; turn < 300 && !isShown(${JSON.stringify(until)}); turn += 1) {
      const named = findProps((props) => props.reviewCard?.card?.openingName && props.onChooseName);
      const asked = findProps((props) => props.step?.kind === 'choice' && props.onChooseAnswer);
      if (press('Suivant') || press('Continuer')) { await wait(250); continue; }
      if (${String(isAnswering)} && asked) asked.onChooseAnswer(asked.step.answerId);
      else if (${String(isAnswering)} && named) named.onChooseName(named.reviewCard.card.openingName);
      else press('Montrer');
      await wait(250);
    }
  })()`);
}

export const PLAY_LINE = run(`(async () => {
  ${FIBERS}
  for (let turn = 0; turn < 120 && !isShown('Revoir la ligne'); turn += 1) {
    const stage = findProps((props) => props.snapshot?.asked && props.onNext);
    const board = findProps((props) => props.onMove && props.fen && props.mover);
    if (stage && board) board.onMove(stage.snapshot.asked.move.uci);
    await wait(250);
  }
})()`);

export function playMoves(movesUci: readonly string[]): { readonly run: string } {
  return run(`(async () => {
    ${FIBERS}
    const findBoard = () => findProps((props) => props.onMove && props.fen && props.mover);
    for (const move of ${JSON.stringify(movesUci)}) {
      for (let turn = 0; turn < 200 && !findBoard(); turn += 1) await wait(50);
      findBoard().onMove(move);
      await wait(150);
    }
  })()`);
}

export function until(text: string): { readonly run: string } {
  return run(`(async () => {
    for (let turn = 0; turn < 400 && !document.body.innerText.includes(${JSON.stringify(text)}); turn += 1)
      await new Promise((resolve) => setTimeout(resolve, 50));
  })()`);
}

export const PRETEND_OFFLINE = run(
  "Object.defineProperty(navigator, 'onLine', { get: () => false })",
);
