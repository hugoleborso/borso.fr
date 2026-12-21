import { selectBotLabelKey, selectBotStyleLabelKey } from '@site/lib/game-labels.core';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { TableButton } from '@site/components/atoms/TableButton';
import { BotSeatRow } from '@site/components/molecules/BotSeatRow';
import { LobbySeatRow } from '@site/components/molecules/LobbySeatRow';
import {
  addSeat,
  readBotLevel,
  readBotStyle,
  canAddSeat,
  hasBotSeat,
  changeBotStyle,
  chooseBotLevel,
  type GameDraft,
  removeSeat,
  toggleBot,
} from '@site/lib/game-draft.core';
import { selectSeatColour } from '@site/styles/player-colours.utils';
import { BOT_STYLES } from '@domain/game-settings.types';
import { Shuffle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const HOST_SEATS = 1;

export interface LockedSeat {
  readonly index: number;
  readonly name: string;
}

interface SeatsEditorProps {
  readonly draft: GameDraft;
  readonly onChange: (change: (current: GameDraft) => GameDraft) => void;
  readonly canRemoveAt: (index: number) => boolean;
  readonly lockedSeats?: readonly LockedSeat[];
  readonly onShuffle?: () => void;
}

// @FollowsBlueprint organism-presentational
export function SeatsEditor({
  draft,
  onChange,
  canRemoveAt,
  lockedSeats = [],
  onShuffle,
}: SeatsEditorProps) {
  const { t } = useTranslation('lobby');
  const { t: translateGame } = useTranslation('game');
  const isSeatAddable = canAddSeat(draft);
  const hasBot = hasBotSeat(draft);
  return (
    <>
      <ul className="flex flex-col gap-1.5">
        {draft.guestSeats.map((seat, index) => {
          const colour = selectSeatColour([], index + HOST_SEATS);
          const locked = lockedSeats.find((candidate) => candidate.index === index);
          const botLevel = readBotLevel(seat);
          const botStyle = readBotStyle(seat);
          if (locked !== undefined) {
            return (
              <LobbySeatRow
                key={index}
                name={locked.name}
                colour={colour}
                botLevel={null}
                isHost={false}
                isOwn={false}
                presence="connected"
              />
            );
          }
          return (
            <BotSeatRow
              key={index}
              colour={colour}
              level={botLevel}
              style={botStyle}
              openLabel={t('seats.open-seat')}
              levelLabel={(level) => translateGame(selectBotLabelKey(level))}
              styleLabel={botStyle === null ? '' : t(selectBotStyleLabelKey(botStyle))}
              toggleLabel={botStyle === null ? t('seats.make-bot') : t('seats.make-open')}
              removeLabel={t('seats.remove')}
              canRemove={canRemoveAt(index)}
              onToggleBot={() => onChange((current) => toggleBot(current, index))}
              onChooseLevel={(level) =>
                onChange((current) => chooseBotLevel(current, index, level))
              }
              onChangeStyle={() => onChange((current) => changeBotStyle(current, index))}
              onRemove={() => onChange((current) => removeSeat(current, index))}
            />
          );
        })}
      </ul>
      {hasBot ? (
        <p className="bg-parchment-light rounded-panel text-ink-soft flex min-h-10 flex-wrap items-center gap-x-3 px-3 text-sm">
          {BOT_STYLES.map((style) => (
            <span key={style} className="inline-flex items-center gap-1">
              <GameIcon concept={`bot-style.${style}`} size={18} />
              {t(selectBotStyleLabelKey(style))}
            </span>
          ))}
        </p>
      ) : null}
      <div className="flex gap-2">
        {isSeatAddable ? (
          <TableButton
            tone="flat"
            size="wide"
            label={t('seats.add')}
            onPress={() => onChange(addSeat)}
          >
            <GameIcon concept="ui.increase" size={20} />
            {t('seats.seat')}
          </TableButton>
        ) : null}
        {onShuffle === undefined ? null : (
          <TableButton tone="flat" size="wide" label={t('seats.shuffle')} onPress={onShuffle}>
            <Shuffle aria-hidden="true" className="size-5" />
            {t('seats.order')}
          </TableButton>
        )}
      </div>
    </>
  );
}
