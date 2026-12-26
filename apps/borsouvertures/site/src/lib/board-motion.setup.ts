import type { BoardPoint } from '@/components/atoms/board-pointer.utils';
import { selectSlideShift } from '@/components/atoms/board-slides.utils';
import { canAnimate, readDuration, type StopMotion, stopNothing } from './motion.setup';

const SLIDE_DURATION_TOKEN = '--motion-board-move';
const SLIDE_EASING = 'cubic-bezier(0.25, 0.6, 0.3, 1)';
const RETURN_EASING = 'ease-out';
const ABOVE_THE_BOARD = 10;
const LONGEST_WAIT_FOR_THE_MOVE_MS = 1000;
const PUT_DOWN_STYLE = { translate: '', scale: '', zIndex: '' };
const AT_HOME: Keyframe = { translate: '0px 0px', scale: '1', zIndex: ABOVE_THE_BOARD };

interface HeldPiece {
  piece: HTMLElement;
  timer: number;
}

const board: { held: HeldPiece | null } = { held: null };

function readSlideDuration(): number {
  return readDuration(SLIDE_DURATION_TOKEN);
}

function readSlideShift(node: HTMLElement): BoardPoint | null {
  const square = node.closest<HTMLElement>('[data-square]')?.dataset.square ?? '';
  const slides = node.closest<HTMLElement>('[data-piece-slides]')?.dataset;
  const orientation = slides?.boardSide === 'black' ? 'black' : 'white';
  return selectSlideShift(slides?.pieceSlides ?? '', square, orientation);
}

export function slidePieceIn(node: HTMLElement | null): void {
  const shift = node === null ? null : readSlideShift(node);
  if (node === null || shift === null || !canAnimate(node)) return;
  node.animate(
    [
      { transform: `translate(${shift.x}%, ${shift.y}%)`, zIndex: ABOVE_THE_BOARD },
      { transform: 'translate(0, 0)', zIndex: ABOVE_THE_BOARD },
    ],
    { duration: readSlideDuration(), easing: SLIDE_EASING },
  );
}

export function fadeTakenPiece(node: HTMLElement | null): void {
  if (node === null || !canAnimate(node)) return;
  const duration = readSlideDuration();
  node.animate([{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], { duration });
}

export function buildCallAfterSlide(
  callback: () => void,
): (node: HTMLElement | null) => StopMotion {
  return (node) => {
    if (node === null) return stopNothing;
    const isSliding = canAnimate(node);
    const timer = window.setTimeout(callback, isSliding ? readSlideDuration() : 0);
    return () => {
      window.clearTimeout(timer);
    };
  };
}

async function waitForSlidingPieces(): Promise<void> {
  const pieces = [...document.querySelectorAll('[data-board-piece]')].filter(canAnimate);
  const slides = pieces.flatMap((piece) => piece.getAnimations());
  await Promise.allSettled(slides.map(({ finished }) => finished));
}

export function buildCallOnceLanded(
  callback: () => void,
): (node: HTMLElement | null) => StopMotion {
  return (node) => {
    const wait = { isStopped: false };
    async function callOnceStill(): Promise<void> {
      await waitForSlidingPieces();
      if (!wait.isStopped) callback();
    }
    const stopTimer = buildCallAfterSlide(() => void callOnceStill())(node);
    return () => {
      wait.isStopped = true;
      stopTimer();
    };
  };
}

function putDown(piece: HTMLElement): void {
  Object.assign(piece.style, PUT_DOWN_STYLE);
}

function forgetHeldPiece(): void {
  const { held } = board;
  if (held === null) return;
  window.clearTimeout(held.timer);
  putDown(held.piece);
  board.held = null;
}

export function followPointer(boardNode: HTMLElement, pointerId: number): void {
  const canFollow = 'setPointerCapture' in boardNode;
  if (canFollow) boardNode.setPointerCapture(pointerId);
}

export function setGrabbing(boardNode: HTMLElement, isGrabbing: boolean): void {
  Object.assign(boardNode.style, { cursor: isGrabbing ? 'grabbing' : '' });
}

export function movePieceUnderFinger(piece: HTMLElement, shift: BoardPoint): void {
  forgetHeldPiece();
  Object.assign(piece.style, {
    translate: `${shift.x}px calc(${shift.y}px + var(--board-lift-y))`,
    scale: 'var(--board-lift-scale)',
    zIndex: ABOVE_THE_BOARD,
  });
}

export function returnPiece(piece: HTMLElement): void {
  const { translate, scale } = getComputedStyle(piece);
  forgetHeldPiece();
  putDown(piece);
  if (!canAnimate(piece)) return;
  piece.animate([{ translate, scale, zIndex: ABOVE_THE_BOARD }, AT_HOME], {
    duration: readSlideDuration(),
    easing: RETURN_EASING,
  });
}

export function returnHeldPiece(): void {
  const { held } = board;
  if (held !== null) returnPiece(held.piece);
}

// @FollowsBlueprint browser-edge-module
export function holdPieceOnSquare(piece: HTMLElement, shift: BoardPoint): void {
  forgetHeldPiece();
  Object.assign(piece.style, { translate: `${shift.x}px ${shift.y}px`, scale: '' });
  const timer = window.setTimeout(forgetHeldPiece, LONGEST_WAIT_FOR_THE_MOVE_MS);
  board.held = { piece, timer };
}

export function holdPieceUntilChoice(piece: HTMLElement, shift: BoardPoint): void {
  holdPieceOnSquare(piece, shift);
  window.clearTimeout(board.held?.timer);
}

export function showAim(aim: HTMLElement | null, centre: BoardPoint | null): void {
  if (aim === null) return;
  aim.toggleAttribute('hidden', centre === null);
  if (centre === null) return;
  Object.assign(aim.style, { translate: `${centre.x}px ${centre.y}px` });
}
