import { isMotionOver, parseDuration, selectCountedValue, selectFlight } from './motion.core';

type StopMotion = () => void;
type MotionRef = (node: HTMLElement | null) => StopMotion;

interface CountUpOptions {
  from: number;
  to: number;
  format: (value: number) => string;
}

const CALM_QUERY = '(prefers-reduced-motion: reduce)';
const FLOATING_STYLE = {
  position: 'fixed',
  zIndex: '35',
  margin: '0',
  pointerEvents: 'none',
  visibility: 'visible',
};

const LANDING_KEYFRAMES: Keyframe[] = [
  { transform: 'scale(1.28)' },
  { transform: 'scale(1.1, 0.86)', offset: 0.45 },
  { transform: 'scale(0.97, 1.05)', offset: 0.75 },
  { transform: 'scale(1)' },
];

const TOTAL_KEYFRAMES: Keyframe[] = [
  { transform: 'scale(1)' },
  { transform: 'scale(1.35)', offset: 0.4 },
  { transform: 'scale(1)' },
];

function stopNothing(): void {
  return undefined;
}

function canAnimate(node: Element): boolean {
  return 'animate' in node && 'matchMedia' in window && !window.matchMedia(CALM_QUERY).matches;
}

function readToken(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function readDuration(name: string): number {
  return parseDuration(readToken(name));
}

function floatClone(node: HTMLElement, box: DOMRect): HTMLElement | null {
  const clone = node.cloneNode(true);
  if (!(clone instanceof HTMLElement)) return null;
  clone.setAttribute('aria-hidden', 'true');
  clone.inert = true;
  Object.assign(clone.style, FLOATING_STYLE, {
    left: `${box.left}px`,
    top: `${box.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
  });
  document.body.append(clone);
  return clone;
}

function removeWhenFinished(clone: HTMLElement, animation: Animation): void {
  animation.addEventListener('finish', () => {
    clone.remove();
  });
}

export function flyPointsToTotal(node: HTMLElement | null): StopMotion {
  const target = document.querySelector('[data-motion-target="daily-points"]');
  if (node === null || target === null || !canAnimate(node)) return stopNothing;
  const box = node.getBoundingClientRect();
  const { shiftX, shiftY } = selectFlight(box, target.getBoundingClientRect());
  const flyingPoints = floatClone(node, box);
  if (flyingPoints === null) return stopNothing;
  const duration = readDuration('--motion-flight');
  const flight = flyingPoints.animate(
    [
      { opacity: 0, transform: 'scale(0.4)' },
      { opacity: 1, transform: 'scale(1.2)', offset: 0.2 },
      { opacity: 1, transform: 'scale(1)', offset: 0.45, easing: 'ease-in' },
      { opacity: 1, transform: `translate(${shiftX}px, ${shiftY}px) scale(0.3)`, offset: 0.98 },
      { opacity: 0, transform: `translate(${shiftX}px, ${shiftY}px) scale(0.3)` },
    ],
    { duration, fill: 'both' },
  );
  removeWhenFinished(flyingPoints, flight);
  target.animate(TOTAL_KEYFRAMES, {
    duration: readDuration('--motion-pop'),
    delay: duration,
    easing: 'ease-out',
  });
  return () => {
    queueMicrotask(() => {
      if (node.isConnected) flyingPoints.remove();
    });
  };
}

function slideCardOut(node: HTMLElement, box: DOMRect): void {
  const leavingCard = floatClone(node, box);
  if (leavingCard === null) return;
  const exit = leavingCard.animate(
    [
      { opacity: 1, transform: 'translateX(0)' },
      { opacity: 0, transform: 'translateX(-70%) rotate(-3deg)' },
    ],
    { duration: readDuration('--motion-slide'), easing: 'ease-in', fill: 'both' },
  );
  removeWhenFinished(leavingCard, exit);
}

export function slideCard(node: HTMLElement | null): StopMotion {
  if (node === null) return stopNothing;
  if (!canAnimate(node)) return stopNothing;
  const entrance = node.animate(
    [
      { opacity: 0, transform: 'translateX(45%)' },
      { opacity: 1, transform: 'translateX(0)' },
    ],
    { duration: readDuration('--motion-slide'), easing: readToken('--ease-out-quick') },
  );
  return () => {
    entrance.cancel();
    const box = node.getBoundingClientRect();
    queueMicrotask(() => {
      if (!node.isConnected) slideCardOut(node, box);
    });
  };
}

export function landPiece(node: HTMLElement | null): StopMotion {
  if (node === null) return stopNothing;
  if (!canAnimate(node)) return stopNothing;
  const landing = window.setTimeout(() => {
    const square = node.dataset.landingSquare ?? '';
    const piece = node.parentElement?.querySelector(`[data-square="${square}"] [data-piece] svg`);
    piece?.animate(LANDING_KEYFRAMES, {
      duration: readDuration('--motion-land'),
      easing: 'ease-out',
    });
  }, readDuration('--motion-board-move'));
  return () => {
    window.clearTimeout(landing);
  };
}

// @FollowsBlueprint browser-edge-module
export function buildCountUp({ from, to, format }: CountUpOptions): MotionRef {
  return (node) => {
    if (node === null || from === to || !canAnimate(node)) return stopNothing;
    const element = node;
    const delay = readDuration('--motion-count-delay');
    const duration = readDuration('--motion-count');
    const startedAt = performance.now() + delay;
    const frame = { id: 0 };
    function drawFrame(): void {
      const progress = (performance.now() - startedAt) / duration;
      element.replaceChildren(format(selectCountedValue(from, to, progress)));
      const isOver = isMotionOver(progress);
      if (!isOver) frame.id = requestAnimationFrame(drawFrame);
    }
    drawFrame();
    return () => {
      cancelAnimationFrame(frame.id);
      element.replaceChildren(format(to));
    };
  };
}
