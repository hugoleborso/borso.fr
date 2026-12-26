/** @Feature sessions */

import { type JSX, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import type { PickStageObject, StageBridge } from '../../lib/stage-bridge.adapter';
import { STAGE_VIEW_KEYS } from '../../lib/stage-geometry.core';
import type { StageScenery } from '../../lib/stage-interaction.core';
import {
  STAGE_LAYER_LABEL_KEY,
  STAGE_LAYERS,
  STAGE_VIEW_LABEL_KEY,
  type StageLabel,
  type StageLabelTone,
  type StageLayer,
  type StageLayers,
} from '../../routes/sessions/gear-stage.core';
import { isFullScreenToggleShown } from '../../routes/sessions/stage-full-screen.core';
import { Chip } from '../atoms/Chip';
import { composeClassName } from '../atoms/class-name.utils';
import { IconButton } from '../atoms/IconButton';
import { BackLink } from '../molecules/BackLink';
import type { PageHeaderBack } from '../molecules/PageHeader';

export type StageLoad = 'loading' | 'ready' | 'failed';

export interface ConcertStageProps {
  readonly bridge: StageBridge;
  readonly load: StageLoad;
  readonly scenery: StageScenery;
  readonly labels: readonly StageLabel[];
  readonly layers: StageLayers;
  readonly back: PageHeaderBack;
  readonly isFullScreen: boolean;
  readonly onPick: PickStageObject;
  readonly onLayerToggle: (layer: StageLayer) => void;
  readonly onFullScreenToggle: () => void;
}

const LABEL_CLASS =
  'invisible pointer-events-none absolute top-0 left-0 z-10 flex w-max items-center gap-1 rounded-sm px-1.5 py-0.5 ' +
  'text-stage-meta font-medium';
const PINNED_LABEL_CLASS =
  'max-w-[calc(100%-0.5rem-env(safe-area-inset-left)-env(safe-area-inset-right))] wrap-anywhere';
const LABEL_TONE_CLASS = {
  picked: 'z-20 bg-stage-ink text-stage-bg',
  installed: 'bg-stage-scrim text-good',
  plain: 'bg-stage-scrim text-stage-ink',
} as const satisfies Readonly<Record<StageLabelTone, string>>;
const CHIP_CLASS = 'text-stage-ink hover:bg-stage-press focus-visible:outline-stage-focus';
const FULL_SCREEN_ROOM_CLASS =
  'pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] ' +
  'portrait:group-has-[article]/full-screen:pb-0 landscape:group-has-[article]/full-screen:pr-0';
const LOAD_MESSAGE_KEY = {
  ready: 'gear.stage.title',
  loading: 'gear.stage.loading',
  failed: 'gear.stage.unavailable',
} as const;

// @FollowsBlueprint organism-imperative-bridge
export function ConcertStage({
  bridge,
  load,
  scenery,
  labels,
  layers,
  back,
  isFullScreen,
  onPick,
  onLayerToggle,
  onFullScreenToggle,
}: ConcertStageProps): JSX.Element {
  const { t } = useTranslation();
  const showScenery = useCallback(
    (layer: HTMLElement | null) => {
      if (layer !== null) bridge.show(scenery, onPick);
    },
    [bridge, scenery, onPick],
  );
  const isReady = load === 'ready';
  const isToggleShown = isFullScreenToggleShown(load === 'failed', isFullScreen);
  return (
    <div
      role="region"
      aria-label={t('gear.stage.title')}
      className={composeClassName(
        'relative flex h-full flex-1 flex-col justify-between overflow-hidden bg-stage-bg text-stage-ink scheme-dark',
        isFullScreen ? FULL_SCREEN_ROOM_CLASS : 'lg:rounded-lg',
      )}
    >
      <div
        ref={bridge.attach}
        className={composeClassName(
          'absolute inset-0 [&>canvas]:absolute [&>canvas]:inset-0',
          isFullScreen ? FULL_SCREEN_ROOM_CLASS : 'stage-landscape:pl-[env(safe-area-inset-left)]',
        )}
      >
        <div ref={showScenery}>
          {labels.map((label) => (
            <span
              key={label.stageObject}
              data-stage-label={label.stageObject}
              data-stage-label-pinned={label.isPinned ? '' : undefined}
              className={composeClassName(
                LABEL_CLASS,
                LABEL_TONE_CLASS[label.tone],
                label.isPinned ? PINNED_LABEL_CLASS : 'whitespace-nowrap',
              )}
            >
              {label.channels.length === 0 ? null : (
                <b className="shrink-0 font-mono">{label.channels}</b>
              )}
              {label.text}
            </span>
          ))}
        </div>
      </div>
      {isReady ? null : (
        <p
          role="status"
          className="absolute inset-0 m-0 flex items-center justify-center px-6 text-center text-meta text-stage-ink-dim"
        >
          {t(LOAD_MESSAGE_KEY[load])}
        </p>
      )}
      {isFullScreen ? null : (
        <div
          className="absolute top-2 left-[calc(0.75rem+env(safe-area-inset-left))] z-30 hidden rounded-pill bg-stage-scrim px-3 stage-landscape:block"
          data-stage-controls
        >
          <BackLink to={back.to} label={back.label} isLabelShown={false} />
        </div>
      )}
      <div
        role="group"
        aria-label={t('gear.stage.layersLabel')}
        data-stage-controls
        className="relative z-30 flex flex-wrap justify-end gap-1.5 px-2 pt-2"
      >
        {isToggleShown ? (
          <IconButton
            data-sheet-focus
            icon={isFullScreen ? 'close' : 'expand'}
            variant="stage"
            label={t(isFullScreen ? 'scene.leave' : 'catalog.fullScreen')}
            onClick={onFullScreenToggle}
            className={composeClassName(
              'mr-auto bg-stage-scrim',
              !isFullScreen && 'stage-landscape:ml-[calc(3.5rem+env(safe-area-inset-left))]',
            )}
          />
        ) : null}
        {STAGE_LAYERS.map((layer) => (
          <Chip
            key={layer}
            pressed={layers[layer]}
            onPress={() => onLayerToggle(layer)}
            className={composeClassName(CHIP_CLASS, 'px-2.5')}
          >
            {t(STAGE_LAYER_LABEL_KEY[layer])}
          </Chip>
        ))}
      </div>
      <div
        role="group"
        aria-label={t('gear.stage.viewsLabel')}
        data-stage-controls
        className={composeClassName(
          'relative z-30 flex flex-wrap gap-1.5 p-2',
          !isFullScreen && 'stage-landscape:pl-[calc(0.5rem+env(safe-area-inset-left))]',
        )}
      >
        {STAGE_VIEW_KEYS.map((view) => (
          <Chip
            key={view}
            onPress={() => bridge.fly(view)}
            className={composeClassName(CHIP_CLASS, 'shrink-0 bg-stage-scrim')}
          >
            {t(STAGE_VIEW_LABEL_KEY[view])}
          </Chip>
        ))}
      </div>
    </div>
  );
}
