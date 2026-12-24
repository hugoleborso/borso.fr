/** @Feature sessions */

import { PerspectiveCamera } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  interpolateSight,
  selectViewSight,
  selectWalkedSight,
  STAGE_FIELD_OF_VIEW,
  type StageAim,
  type StageSight,
  type WalkKey,
} from './stage-geometry.core';
import { selectFlightProgress, selectStepSeconds, selectWalkKey } from './stage-interaction.core';

const LENS = { fieldOfView: STAGE_FIELD_OF_VIEW, aspect: 1, near: 0.05, far: 60 } as const;
const ORBIT = { maxPolarAngle: 1.5, minDistance: 0.5, maxDistance: 32 } as const;
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const KEYBOARD_OWNERS =
  'input, select, textarea, [role="tab"], [role="radio"], [role="dialog"], [role="menu"]';

interface StageFlight {
  readonly from: StageSight;
  readonly towards: StageSight;
  readonly startedAt: number | null;
}

export interface StageCamera {
  readonly camera: PerspectiveCamera;
  readonly flyTo: (aim: StageAim) => void;
  readonly readAim: () => StageAim;
  readonly resize: (aspect: number) => void;
  readonly advance: (now: number) => void;
  readonly close: () => void;
}

function isOnKeyboardOwner(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(KEYBOARD_OWNERS) !== null;
}

// @FollowsBlueprint adapter-external-service
export function openStageCamera(canvas: HTMLElement, requestRender: () => void): StageCamera {
  const camera = new PerspectiveCamera(LENS.fieldOfView, LENS.aspect, LENS.near, LENS.far);
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, ORBIT);
  const heldKeys = new Map<string, WalkKey>();
  const listening = new AbortController();
  let flight: StageFlight | null = null;
  let heldAim: StageAim | null = null;
  // Stryker disable next-line BooleanLiteral: equivalent mutant, the key press that starts a walk always sets the pace first.
  let isFast = false;
  let lastStepAt: number | null = null;

  const readSight = (): StageSight => ({
    eye: camera.position.clone(),
    target: controls.target.clone(),
  });
  const letGoOfAim = (): void => {
    flight = null;
    heldAim = null;
  };
  const applySight = ({ eye, target }: StageSight): void => {
    controls.removeEventListener('change', letGoOfAim);
    camera.position.set(eye.x, eye.y, eye.z);
    controls.target.set(target.x, target.y, target.z);
    controls.update();
    controls.addEventListener('change', letGoOfAim);
  };
  const advanceFlight = (now: number): void => {
    if (flight === null) return;
    const startedAt = flight.startedAt ?? now;
    const isMotionReduced = window.matchMedia(REDUCED_MOTION_QUERY).matches;
    const progress = selectFlightProgress(startedAt, now, isMotionReduced);
    applySight(interpolateSight(flight.from, flight.towards, progress));
    const hasLanded = progress === 1;
    flight = hasLanded ? null : { ...flight, startedAt };
    requestRender();
  };
  const advanceWalk = (now: number): void => {
    const isStandingStill = heldKeys.size === 0;
    if (isStandingStill) {
      lastStepAt = null;
      return;
    }
    const seconds = selectStepSeconds(lastStepAt, now);
    lastStepAt = now;
    applySight(selectWalkedSight(readSight(), { keys: [...heldKeys.values()], isFast, seconds }));
    requestRender();
  };

  applySight(selectViewSight('audience', LENS.aspect, []));
  controls.addEventListener('change', requestRender);
  window.addEventListener(
    'keydown',
    (event) => {
      isFast = event.shiftKey;
      const walkKey = selectWalkKey({
        key: event.key,
        isShortcut: event.metaKey || event.ctrlKey || event.altKey,
        isKeyboardTaken: isOnKeyboardOwner(event.target),
      });
      if (walkKey === null) return;
      event.preventDefault();
      letGoOfAim();
      heldKeys.set(event.key, walkKey);
      requestRender();
    },
    { signal: listening.signal },
  );
  window.addEventListener(
    'keyup',
    (event) => {
      isFast = event.shiftKey;
      heldKeys.delete(event.key);
    },
    { signal: listening.signal },
  );
  window.addEventListener('blur', () => heldKeys.clear(), { signal: listening.signal });

  return {
    camera,
    flyTo: (aim) => {
      heldAim = aim;
      flight = { from: readSight(), towards: aim(camera.aspect), startedAt: null };
      requestRender();
    },
    readAim: () => {
      const sight = readSight();
      return heldAim ?? (() => sight);
    },
    resize: (aspect) => {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      if (heldAim === null) return;
      const sight = heldAim(aspect);
      if (flight === null) applySight(sight);
      else flight = { ...flight, towards: sight };
    },
    advance: (now) => {
      advanceFlight(now);
      advanceWalk(now);
    },
    close: () => {
      listening.abort();
      controls.dispose();
    },
  };
}
