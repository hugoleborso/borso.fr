import { selectColourLabelKey, selectModeLabelKey } from '@site/lib/game-labels.core';
import {
  MAXIMUM_NICKNAME_LENGTH,
  PLAYER_COLOURS,
  type PlayerColour,
} from '@domain/game-settings.types';
import { ColourDisc } from '@site/components/atoms/ColourDisc';
import { PageShell } from '@site/components/atoms/PageShell';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { TableButton } from '@site/components/atoms/TableButton';
import { TableCard } from '@site/components/atoms/TableCard';
import { TextField } from '@site/components/atoms/TextField';
import { ColourChoice } from '@site/components/molecules/ColourChoice';
import { ScreenHeader } from '@site/components/molecules/ScreenHeader';
import { loadProfile } from '@site/lib/device-profile.store';
import { canOpenLobby } from '@site/lib/game-draft.core';
import type { GameCache } from '@site/lib/game-cache.core';
import {
  countSeated,
  listTakenColours,
  selectFreeColour,
  selectHostNickname,
} from '@site/lib/lobby-screen.core';
import { goBack } from '@site/lib/navigation.store';
import { useJoinGame } from '@site/lib/queries/game.queries';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

const MODE_CONCEPT = { classic: 'ui.mode-classic', rush: 'ui.mode-rush' } as const;

interface JoinScreenProps {
  readonly cache: GameCache;
  readonly onJoined: () => void;
}

// @FollowsBlueprint organism-query-owning
export function JoinScreen({ cache, onJoined }: JoinScreenProps) {
  const { t } = useTranslation('lobby');
  const [nickname, setNickname] = useState(() => loadProfile().nickname);
  const taken = listTakenColours(cache);
  const [colour, setColour] = useState<PlayerColour | null>(() =>
    selectFreeColour(taken, PLAYER_COLOURS),
  );
  const joinGame = useJoinGame(cache.code);
  const { settings } = cache.view;
  const isFull = countSeated(cache) >= settings.seatCount;

  return (
    <PageShell>
      <ScreenHeader
        title={t('join.title')}
        backLabel={t('back')}
        onBack={() => goBack({ name: 'home' })}
      />
      <div className="flex flex-1 flex-col gap-[5px]">
        <TableCard>
          <div className="flex items-center gap-2">
            <GameIcon concept="ui.host" size={22} className="text-gold-deep" />
            <div className="min-w-0 flex-1">
              <p className="font-display flex flex-wrap gap-x-1 text-base">
                <span className="line-clamp-2 max-w-full wrap-anywhere">
                  {selectHostNickname(cache)}
                </span>
                <span>{t('join.invites')}</span>
              </p>
              <p className="font-display text-ink-soft text-label">
                {t('join.seats', { seated: countSeated(cache), total: settings.seatCount })}
              </p>
            </div>
            <span className="flex -space-x-2">
              {cache.table.map((seated) => {
                const paint = paintPlayerColour(seated.colour);
                return (
                  <ColourDisc
                    key={seated.seat}
                    fill={paint.body}
                    ink={paint.ink}
                    size={26}
                    isDashed={seated.bot !== null}
                  >
                    {seated.bot === null ? null : (
                      <GameIcon concept={`bot-level.${seated.bot.level}`} size={14} />
                    )}
                  </ColourDisc>
                );
              })}
            </span>
          </div>
          <div className="font-display text-ink-soft flex items-center gap-3 text-sm">
            <span className="flex items-center gap-1">
              <GameIcon concept="ui.point-target" size={16} className="text-gold-deep" />
              {settings.pointTarget}
            </span>
            <span className="flex items-center gap-1">
              <GameIcon concept={MODE_CONCEPT[settings.mode]} size={16} />
              {t(selectModeLabelKey(settings.mode))}
            </span>
            {settings.friendlyBlocker ? (
              <span className="flex items-center gap-1">
                <GameIcon concept="marker.blocker" size={16} />
                {t('join.friendly')}
              </span>
            ) : null}
          </div>
        </TableCard>
        <h2 className="font-display text-ink-soft text-label">{t('seats.nickname')}</h2>
        <TextField
          value={nickname}
          label={t('seats.nickname')}
          placeholder={t('seats.nicknamePlaceholder')}
          onChange={setNickname}
          maxLength={MAXIMUM_NICKNAME_LENGTH}
        />
        <h2 className="font-display text-ink-soft text-label">{t('join.colour')}</h2>
        <ColourChoice
          chosen={colour}
          taken={taken}
          label={t('join.colour')}
          colourLabel={(candidate) => t(selectColourLabelKey(candidate))}
          onChoose={setColour}
        />
      </div>
      {joinGame.isError ? <p className="text-no text-sm">{t('failed')}</p> : null}
      <TableButton
        tone="primary"
        size="action"
        isDisabled={!canOpenLobby(nickname)}
        isBusy={joinGame.isPending}
        onPress={() =>
          joinGame.mutate({ nickname: nickname.trim(), colour }, { onSuccess: onJoined })
        }
      >
        <GameIcon concept={isFull ? 'ui.spectator' : 'ui.join'} size={22} />
        {isFull ? t('join.watch') : t('join.submit')}
      </TableButton>
    </PageShell>
  );
}
