import type { PlayerColour } from '@domain/game-settings.types';
import { BuildTile } from '@site/components/molecules/BuildTile';
import type { BuildChoice, BuildTileState } from '@site/lib/build-choices.core';
import { selectBuildLabelKey } from '@site/lib/game-labels.core';
import { useTranslation } from 'react-i18next';

interface GameBottomRowProps {
  readonly buildTiles: readonly BuildTileState[];
  readonly chosenBuild: BuildChoice | null;
  readonly canPlan: (choice: BuildChoice) => boolean;
  readonly ownColour: PlayerColour | null;
  readonly onChooseBuild: (tile: BuildTileState) => void;
}

// @FollowsBlueprint organism-presentational
export function GameBottomRow({
  buildTiles,
  chosenBuild,
  canPlan,
  ownColour,
  onChooseBuild,
}: GameBottomRowProps) {
  const { t } = useTranslation('game');
  return (
    <div className="flex h-17 shrink-0 gap-1 lg:h-20" data-testid="bottom-row">
      {buildTiles.map((tile) => {
        const isPlannable = canPlan(tile.choice);
        const name = t(selectBuildLabelKey(tile.choice));
        return (
          <BuildTile
            key={tile.choice}
            concept={tile.concept}
            colour={ownColour}
            cost={tile.cost}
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
  );
}
