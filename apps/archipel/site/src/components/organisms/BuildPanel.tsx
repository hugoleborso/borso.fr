import type { Action } from '@domain/action.types';
import type { PlayerColour } from '@domain/game-settings.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { SheetPanel } from '@site/components/atoms/SheetPanel';
import { BuildRow } from '@site/components/molecules/BuildRow';
import { ImprovementRow } from '@site/components/organisms/cities/ImprovementRow';
import {
  type BuildChoice,
  type BuildTileState,
  projectBuildTiles,
} from '@site/lib/build-choices.core';
import { projectImprovementTracks } from '@site/lib/cities-screen.core';
import { useEscapeKey } from '@site/lib/escape-key.hook';
import { selectBuildLabelKey } from '@site/lib/game-labels.core';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

interface BuildPanelProps {
  readonly view: SeatView;
  readonly chosenBuild: BuildChoice | null;
  readonly canPlan: (choice: BuildChoice) => boolean;
  readonly ownColour: PlayerColour | null;
  readonly isWide: boolean;
  readonly onChooseBuild: (tile: BuildTileState) => void;
  readonly onImprove: (action: Action) => void;
  readonly onDismiss: () => void;
}

const ROOM_A_ROW_GIVES = 4;

// @FollowsBlueprint organism-presentational
export function BuildPanel({
  view,
  chosenBuild,
  canPlan,
  ownColour,
  isWide,
  onChooseBuild,
  onImprove,
  onDismiss,
}: BuildPanelProps) {
  const { t } = useTranslation('game');
  useEscapeKey(isWide ? onDismiss : null, 'layer');
  const tracks = projectImprovementTracks(view);
  const tiles = projectBuildTiles(view);
  const content = (
    <>
      {tracks.length === 0 ? null : <ImprovementRow tracks={tracks} onImprove={onImprove} />}
      <div
        className={clsx(
          'grid gap-2',
          isWide ? 'min-h-0 auto-rows-[minmax(0,3rem)]' : 'landscape:grid-cols-2',
        )}
      >
        {tiles.map((tile) => {
          const isPlannable = canPlan(tile.choice);
          const name = t(selectBuildLabelKey(tile.choice));
          return (
            <BuildRow
              key={tile.choice}
              concept={tile.concept}
              colour={ownColour}
              price={tile.price}
              name={name}
              label={isPlannable ? t('plan.tile', { build: name }) : name}
              left={tile.left}
              isAvailable={tile.isAvailable || isPlannable}
              isChosen={chosenBuild === tile.choice}
              isPlanning={isPlannable}
              onPress={() => onChooseBuild(tile)}
            />
          );
        })}
      </div>
    </>
  );
  if (isWide) {
    return (
      <section
        role="dialog"
        aria-label={t('build.title')}
        className="bg-panel-face rounded-panel shadow-float animate-pop relative flex max-h-full min-h-0 flex-col gap-2 px-3 py-2.5"
        style={{ marginTop: `-${tiles.length * ROOM_A_ROW_GIVES}px` }}
      >
        {content}
      </section>
    );
  }
  return (
    <div className="contents landscape:[--sheet-width:44rem]">
      <SheetPanel dim="medium" label={t('build.title')} isTitled onDismiss={onDismiss}>
        {content}
      </SheetPanel>
    </div>
  );
}
