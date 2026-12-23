/** @Feature sessions */

import type { StageObject } from '@domain/stage-plot.core';
import type { StageViewKey } from './stage-geometry.core';
import type { StageScenery } from './stage-interaction.core';
import type { openStageScene, StageControl } from './stage-scene.adapter';

export type PickStageObject = (stageObject: StageObject) => void;

export interface StageBridge {
  readonly attach: (host: HTMLElement | null) => (() => void) | undefined;
  readonly show: (scenery: StageScenery, onPick: PickStageObject) => void;
  readonly fly: (view: StageViewKey) => void;
}

export interface StageBridgeEvents {
  readonly onReady: () => void;
  readonly onFailure: () => void;
}

type SceneLoader = () => Promise<{ readonly openStageScene: typeof openStageScene }>;

const loadStageScene: SceneLoader = async () => await import('./stage-scene.adapter');

// @FollowsBlueprint injected-browser-api
export function createStageBridge(
  events: StageBridgeEvents,
  loadScene: SceneLoader = loadStageScene,
): StageBridge {
  let control: StageControl | null = null;
  let latestScenery: StageScenery | null = null;
  let answerPick: PickStageObject | null = null;
  return {
    attach: (host) => {
      if (host === null) return undefined;
      let isDetached = false;
      void loadScene()
        .then((scene) => {
          if (isDetached) return;
          control = scene.openStageScene(host, (stageObject) => answerPick?.(stageObject));
          if (latestScenery !== null) control.show(latestScenery);
          events.onReady();
        })
        .catch((error: unknown) => {
          console.error(error);
          if (!isDetached) events.onFailure();
        });
      return () => {
        isDetached = true;
        control?.close();
        control = null;
      };
    },
    show: (scenery, onPick) => {
      answerPick = onPick;
      latestScenery = scenery;
      control?.show(scenery);
    },
    fly: (view) => control?.fly(view),
  };
}
