import { isFixedStageObject, isStageObject, type StageObject } from '@domain/stage-plot.core';
import type { WalkKey } from './stage-geometry.core';
import { findStageCable } from './stage-wiring.core';

export interface StageScenery {
  readonly selected: StageObject | null;
  readonly litObjects: readonly StageObject[] | null;
  readonly listedObjects: readonly StageObject[];
  readonly areCablesShown: boolean;
  readonly areMusiciansShown: boolean;
}

export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

const WALK_KEYS: readonly WalkKey[] = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

export interface KeyPress {
  readonly key: string;
  readonly isShortcut: boolean;
  readonly isKeyboardTaken: boolean;
}

// @FollowsBlueprint core-decision
export function selectWalkKey({ key, isShortcut, isKeyboardTaken }: KeyPress): WalkKey | null {
  if (isShortcut || isKeyboardTaken) return null;
  return WALK_KEYS.find((walkKey) => walkKey === key) ?? null;
}

const FLIGHT_MILLISECONDS = 650;

export function selectFlightProgress(
  startedAt: number,
  now: number,
  isMotionReduced: boolean,
): number {
  return isMotionReduced ? 1 : Math.min(1, (now - startedAt) / FLIGHT_MILLISECONDS);
}

const FIRST_STEP_SECONDS = 0.016;
const LONGEST_STEP_SECONDS = 0.05;
const MILLISECONDS_PER_SECOND = 1000;

export function selectStepSeconds(lastStepAt: number | null, now: number): number {
  if (lastStepAt === null) return FIRST_STEP_SECONDS;
  return Math.min(LONGEST_STEP_SECONDS, (now - lastStepAt) / MILLISECONDS_PER_SECOND);
}

const TAP_TRAVEL_PIXELS = 6;

export function isTap(pressedAt: ScreenPoint | null, releasedAt: ScreenPoint): boolean {
  if (pressedAt === null) return false;
  return Math.hypot(releasedAt.x - pressedAt.x, releasedAt.y - pressedAt.y) < TAP_TRAVEL_PIXELS;
}

export function isHovering(pointer: {
  readonly pointerType: string;
  readonly buttons: number;
}): boolean {
  return pointer.pointerType === 'mouse' && pointer.buttons === 0;
}

const HALF = 0.5;

export function toSceneCoordinates(
  screen: ScreenPoint,
  bounds: {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
  },
): ScreenPoint {
  return {
    x: (screen.x - bounds.left) / (bounds.width * HALF) - 1,
    y: 1 - (screen.y - bounds.top) / (bounds.height * HALF),
  };
}

export function selectAspect(width: number, height: number): number {
  return width / Math.max(1, height);
}

export function selectObjectToVisit(
  selected: StageObject | null,
  alreadyShown: StageObject | null,
): StageObject | null {
  return selected === alreadyShown ? null : selected;
}

const CABLE_LOOKS = {
  plain: { opacity: 1, emissiveIntensity: 0.25 },
  lit: { opacity: 1, emissiveIntensity: 0.8 },
  dimmed: { opacity: 0.12, emissiveIntensity: 0.25 },
} as const;

export type CableLook = (typeof CABLE_LOOKS)[keyof typeof CABLE_LOOKS];

export function selectCableLook(name: string, lit: readonly string[] | null): CableLook {
  if (lit === null) return CABLE_LOOKS.plain;
  return lit.includes(name) ? CABLE_LOOKS.lit : CABLE_LOOKS.dimmed;
}

export function isLayerShown(name: string, scenery: StageScenery): boolean {
  if (name === 'musicians') return scenery.areMusiciansShown;
  if (name === 'cables' || name === 'wireless-links') return scenery.areCablesShown;
  return true;
}

export function isObjectDrawn(
  stageObject: StageObject,
  { listedObjects }: Pick<StageScenery, 'listedObjects'>,
): boolean {
  return isFixedStageObject(stageObject) || listedObjects.includes(stageObject);
}

export function pairStageObjects<Node extends { readonly name: string }>(
  nodes: readonly Node[],
): readonly (readonly [StageObject, Node])[] {
  const pairs: (readonly [StageObject, Node])[] = [];
  for (const node of nodes) {
    if (isStageObject(node.name)) pairs.push([node.name, node]);
  }
  return pairs;
}

const OVERHEAD_NAMES: ReadonlySet<string> = new Set(['beam', 'stage-lights']);
const OVERHEAD_HEIGHT = 2.65;

export function isOverhead(name: string): boolean {
  return OVERHEAD_NAMES.has(name);
}

export function isOverheadShown(eyeHeight: number, isMarked: boolean): boolean {
  return isMarked || eyeHeight < OVERHEAD_HEIGHT;
}

export interface NamedNode {
  readonly name: string;
  readonly parent: NamedNode | null;
}

export function findStageObjectAround(node: NamedNode): StageObject | null {
  if (isStageObject(node.name)) return node.name;
  return node.parent === null ? null : findStageObjectAround(node.parent);
}

export interface ShownNode {
  readonly visible: boolean;
  readonly parent: ShownNode | null;
}

export function isNodeShown(node: ShownNode): boolean {
  return node.visible && (node.parent === null || isNodeShown(node.parent));
}

export function listHaloedObjects({
  selected,
  litObjects,
}: Pick<StageScenery, 'selected' | 'litObjects'>): readonly StageObject[] {
  const marked = selected === null ? (litObjects ?? []) : [selected];
  return marked.filter((stageObject) => findStageCable(stageObject) === null);
}

export function areAllOpaque(materials: readonly { readonly transparent: boolean }[]): boolean {
  return !materials.some((material) => material.transparent);
}
