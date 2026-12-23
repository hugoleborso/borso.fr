/** @Feature sessions */

import type { StageObject } from '@domain/stage-plot.core';
import {
  ACESFilmicToneMapping,
  PCFShadowMap,
  type PerspectiveCamera,
  Raycaster,
  Vector2,
  WebGLRenderer,
} from 'three';
import { openStageCamera } from './stage-camera.adapter';
import { type StageViewKey, selectViewSight } from './stage-geometry.core';
import { placeLabels, selectLabelFrame, toFramePoint } from './stage-label-placement.core';
import {
  isHovering,
  isTap,
  type ScreenPoint,
  selectAspect,
  selectObjectToVisit,
  type StageScenery,
  toSceneCoordinates,
} from './stage-interaction.core';
import { buildStageModel, type StageModel } from './stage-model.adapter';

const SHARPEST_PIXEL_RATIO = 2;
const EXPOSURE = 0.8;

export const STAGE_LABEL_ATTRIBUTE = 'data-stage-label';
export const STAGE_LABEL_PINNED_ATTRIBUTE = 'data-stage-label-pinned';

export interface StageControl {
  readonly show: (scenery: StageScenery) => void;
  readonly fly: (view: StageViewKey) => void;
  readonly close: () => void;
}

function buildRenderer(): WebGLRenderer {
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, SHARPEST_PIXEL_RATIO));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = EXPOSURE;
  return renderer;
}

function drawLabels(host: HTMLElement, model: StageModel, camera: PerspectiveCamera): void {
  const size = { width: host.clientWidth, height: host.clientHeight };
  const labels = [...host.querySelectorAll<HTMLElement>(`[${STAGE_LABEL_ATTRIBUTE}]`)];
  const boxes = placeLabels(
    labels.map((label) => {
      const anchor = model.findAnchor(String(label.getAttribute(STAGE_LABEL_ATTRIBUTE)));
      return {
        ...toFramePoint(anchor?.clone().project(camera) ?? null, size),
        isPinned: label.hasAttribute(STAGE_LABEL_PINNED_ATTRIBUTE),
        width: label.offsetWidth,
        height: label.offsetHeight,
      };
    }),
    selectLabelFrame(size, Number.parseFloat(getComputedStyle(host).paddingTop) || 0),
  );
  for (const [index, labelElement] of labels.entries()) {
    const box = boxes[index] ?? null;
    labelElement.style.visibility = box === null ? 'hidden' : 'visible';
    if (box !== null) labelElement.style.transform = `translate(${box.left}px, ${box.top}px)`;
  }
}

// @FollowsBlueprint adapter-external-service
export function openStageScene(
  host: HTMLElement,
  onPick: (stageObject: StageObject) => void,
): StageControl {
  const renderer = buildRenderer();
  const canvas = renderer.domElement;
  let pendingFrame: number | null = null;
  let pressedAt: ScreenPoint | null = null;
  let shownSelection: StageObject | null = null;

  const requestRender = (): void => {
    pendingFrame ??= window.requestAnimationFrame(renderFrame);
  };
  const model = buildStageModel(requestRender);
  const stageCamera = openStageCamera(canvas, requestRender);
  const renderFrame = (now: number): void => {
    pendingFrame = null;
    stageCamera.advance(now);
    model.hideOverheadFrom(stageCamera.camera.position.y);
    renderer.render(model.root, stageCamera.camera);
    drawLabels(host, model, stageCamera.camera);
  };
  const pickAt = (event: PointerEvent): StageObject | null => {
    const bounds = canvas.getBoundingClientRect();
    const { x, y } = toSceneCoordinates({ x: event.clientX, y: event.clientY }, bounds);
    const raycaster = new Raycaster();
    raycaster.setFromCamera(new Vector2(x, y), stageCamera.camera);
    return model.pick(raycaster);
  };
  const fly = (view: StageViewKey): void =>
    stageCamera.flyTo((aspect) => selectViewSight(view, aspect));
  const fitHost = (): void => {
    const isHostShown = Math.min(host.clientWidth, host.clientHeight) > 0;
    if (!isHostShown) return;
    renderer.setSize(host.clientWidth, host.clientHeight);
    stageCamera.resize(selectAspect(host.clientWidth, host.clientHeight));
    requestRender();
  };

  canvas.addEventListener('pointerdown', (event) => {
    pressedAt = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener('pointerup', (event) => {
    const isTapped = isTap(pressedAt, { x: event.clientX, y: event.clientY });
    pressedAt = null;
    if (!isTapped) return;
    const picked = pickAt(event);
    if (picked !== null) onPick(picked);
  });
  canvas.addEventListener('pointermove', (event) => {
    const isLookingForAnObject = isHovering(event);
    if (!isLookingForAnObject) return;
    canvas.style.cursor = pickAt(event) === null ? 'grab' : 'pointer';
  });
  const resizing = new ResizeObserver(fitHost);
  resizing.observe(host);
  host.prepend(canvas);
  fitHost();
  fly('audience');

  return {
    show: (scenery) => {
      model.show(scenery);
      const visited = selectObjectToVisit(scenery.selected, shownSelection);
      const aim = model.findAim(String(visited));
      if (aim !== null) stageCamera.flyTo(aim);
      shownSelection = scenery.selected;
      requestRender();
    },
    fly,
    close: () => {
      if (pendingFrame !== null) window.cancelAnimationFrame(pendingFrame);
      resizing.disconnect();
      stageCamera.close();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
