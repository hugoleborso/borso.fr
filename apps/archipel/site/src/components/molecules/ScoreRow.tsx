import { clsx } from 'clsx';
import type { PlayerColour } from '@domain/game-settings.types';
import { ColourDisc } from '@site/components/atoms/ColourDisc';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { PointsCoin } from '@site/components/atoms/PointsCoin';
import { ConceptIcon } from '@site/components/molecules/ConceptIcon';
import { paintPlayerColour } from '@site/styles/player-colours.utils';

interface ScoreRowProps {
  readonly rank: number;
  readonly name: string;
  readonly colour: PlayerColour;
  readonly points: number;
  readonly settlementsBuilt: number;
  readonly citiesBuilt: number;
  readonly hasLongestRoad: boolean;
  readonly hasLargestArmy: boolean;
  readonly isWinner: boolean;
}

// @FollowsBlueprint molecule-sized-to-the-fullest-table
export function ScoreRow({
  rank,
  name,
  colour,
  points,
  settlementsBuilt,
  citiesBuilt,
  hasLongestRoad,
  hasLargestArmy,
  isWinner,
}: ScoreRowProps) {
  const paint = paintPlayerColour(colour);
  return (
    <li
      className={clsx(
        'rounded-panel flex min-h-[54px] shrink-0 py-1 items-center gap-2 px-2',
        isWinner ? 'bg-highlight' : 'bg-well',
      )}
    >
      <span
        className={clsx('text-row min-w-2 text-center', isWinner ? 'text-link' : 'text-ink-soft')}
      >
        {rank}
      </span>
      <ColourDisc fill={paint.body} ink={paint.ink} size={34} />
      <span className="text-row min-w-0 flex-1 leading-5 wrap-anywhere">{name}</span>
      <span className="text-label flex items-center gap-1">
        <ConceptIcon concept="action.place-settlement" colour={colour} size={16} />
        {settlementsBuilt}
        <ConceptIcon concept="action.place-city" colour={colour} size={16} />
        {citiesBuilt}
        {hasLongestRoad ? (
          <GameIcon concept="award.longest-road" size={16} className="text-gold-deep" />
        ) : null}
        {hasLargestArmy ? (
          <GameIcon concept="award.largest-army" size={16} className="text-gold-deep" />
        ) : null}
      </span>
      <PointsCoin points={points} size="score" />
    </li>
  );
}
