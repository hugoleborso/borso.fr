import type { PlayerColour } from '@domain/game-settings.types';
import { ColourDisc } from '@site/components/atoms/ColourDisc';
import { PersonBust } from '@site/components/atoms/PersonBust';
import { RobotFace } from '@site/components/atoms/RobotFace';
import { paintPlayerColour } from '@site/styles/player-colours.utils';

interface SeatFaceProps {
  readonly colour: PlayerColour;
  readonly isBot: boolean;
  readonly size: number;
  readonly withBust?: boolean;
}

const BUST_SHARE = 0.6;

// @FollowsBlueprint molecule-presentational
export function SeatFace({ colour, isBot, size, withBust = false }: SeatFaceProps) {
  if (isBot) return <RobotFace colour={colour} size={size} className="shrink-0" />;
  const paint = paintPlayerColour(colour);
  return (
    <ColourDisc fill={paint.body} ink={paint.ink} size={size}>
      {withBust ? <PersonBust size={size * BUST_SHARE} /> : null}
    </ColourDisc>
  );
}
