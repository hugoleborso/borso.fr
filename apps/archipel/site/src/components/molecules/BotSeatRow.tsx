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
    <li
      className="bg-parchment border-parchment-edge rounded-panel shadow-panel flex min-h-16 items-center gap-1 overflow-hidden border-[1.5px] py-1.5 pr-2"
      style={{ borderLeft: `5px solid ${paint.body}` }}
    >
      <button
        type="button"
        aria-label={toggleLabel}
        onClick={onToggleBot}
        className="pressable ml-1.5 shrink-0"
      >
        {level === null ? (
          <span className="border-parchment-edge text-ink-soft inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-dashed">
            <GameIcon concept="ui.add-seat" size={20} />
          </span>
        ) : (
          <ColourDisc fill={paint.body} ink={paint.ink} size={40} isDashed>
            <GameIcon concept="marker.bot" size={22} />
          </ColourDisc>
        )}
      </button>
      {level === null ? (
        <span className="font-display text-row text-ink-soft min-w-0 flex-1 truncate">
          {openLabel}
        </span>
      ) : (
        <span className="flex min-w-0 flex-1 gap-1">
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
