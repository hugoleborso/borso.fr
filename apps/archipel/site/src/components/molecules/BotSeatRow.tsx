import {
  BOT_LEVELS,
  type BotLevel,
  type BotStyle,
  type PlayerColour,
} from '@domain/game-settings.types';
import { ColourDisc } from '@site/components/atoms/ColourDisc';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { IconButton } from './IconButton';

interface BotSeatRowProps {
  readonly colour: PlayerColour;
  readonly level: BotLevel | null;
  readonly style: BotStyle | null;
  readonly openLabel: string;
  readonly levelLabel: (level: BotLevel) => string;
  readonly styleLabel: string;
  readonly toggleLabel: string;
  readonly removeLabel: string;
  readonly canRemove: boolean;
  readonly onToggleBot: () => void;
  readonly onChooseLevel: (level: BotLevel) => void;
  readonly onChangeStyle: () => void;
  readonly onRemove: () => void;
}

// @FollowsBlueprint molecule-sized-to-the-fullest-table
export function BotSeatRow({
  colour,
  level,
  style,
  openLabel,
  levelLabel,
  styleLabel,
  toggleLabel,
  removeLabel,
  canRemove,
  onToggleBot,
  onChooseLevel,
  onChangeStyle,
  onRemove,
}: BotSeatRowProps) {
  const paint = paintPlayerColour(colour);
  return (
    <li className="bg-parchment rounded-panel shadow-panel flex narrow:flex-wrap min-h-16 items-center narrow:justify-end gap-1 overflow-hidden py-1.5 short:min-h-0 short:py-[3px] pr-2 pl-2.5">
      <button
        type="button"
        aria-label={toggleLabel}
        onClick={onToggleBot}
        className="pressable shrink-0"
      >
        {level === null ? (
          <ColourDisc fill={paint.body} ink={paint.ink} size={40} isDashed>
            <GameIcon concept="ui.add-seat" size={20} />
          </ColourDisc>
        ) : (
          <ColourDisc fill={paint.body} ink={paint.ink} size={40} isDashed>
            <GameIcon concept="marker.bot" size={22} />
          </ColourDisc>
        )}
      </button>
      {level === null ? (
        <span className="text-row text-ink-soft min-w-0 flex-1 truncate">{openLabel}</span>
      ) : (
        <span className="flex min-w-0 narrow:min-w-fit flex-1 gap-1">
          {BOT_LEVELS.map((candidate) => (
            <IconButton
              key={candidate}
              concept={`bot-level.${candidate}`}
              label={levelLabel(candidate)}
              tone={candidate === level ? 'picked' : 'choice'}
              isPressed={candidate === level}
              onPress={() => onChooseLevel(candidate)}
              iconSize={20}
            />
          ))}
        </span>
      )}
      {style === null ? null : (
        <IconButton
          concept={`bot-style.${style}`}
          label={styleLabel}
          tone="paper"
          onPress={onChangeStyle}
        />
      )}
      {canRemove ? (
        <IconButton
          concept="marker.refuse"
          label={removeLabel}
          tone="paper"
          onPress={onRemove}
          iconSize={18}
        />
      ) : null}
    </li>
  );
}
