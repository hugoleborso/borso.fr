import type { PlayerColour } from '@domain/game-settings.types';
import { ColourDisc } from '@site/components/atoms/ColourDisc';
import { RobotFace } from '@site/components/atoms/RobotFace';
import { paintPlayerColour } from '@site/styles/player-colours.utils';

interface SeatFaceProps {
  readonly colour: PlayerColour;
  readonly isBot: boolean;
  readonly size: number;
}

// @FollowsBlueprint molecule-presentational
export function SeatFace({ colour, isBot, size }: SeatFaceProps) {
  if (isBot) return <RobotFace colour={colour} size={size} className="shrink-0" />;
  const paint = paintPlayerColour(colour);
  return <ColourDisc fill={paint.body} ink={paint.ink} size={size} />;
}
