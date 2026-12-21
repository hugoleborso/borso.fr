import { ColourDisc } from '@site/components/atoms/ColourDisc';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { TableButton } from '@site/components/atoms/TableButton';
import { SheetPanel } from '@site/components/atoms/SheetPanel';
import { IconButton } from '@site/components/molecules/IconButton';
import { ScoreRow } from '@site/components/molecules/ScoreRow';
import { CreateGroupForm } from '@site/components/organisms/groups/CreateGroupForm';
import type { GameCache } from '@site/lib/game-cache.core';
import {
  countBuildings,
  projectPanels,
  rankSeats,
  type RematchStep,
  selectOwnSeat,
  selectRematchStep,
} from '@site/lib/game-screen.core';
import { navigateTo } from '@site/lib/navigation.store';
import { measureGameLength } from '@site/lib/rush-screen.core';
import { countMinutes } from '@site/lib/history/history-format.utils';
import { measureRecordedSeconds } from '@domain/views/record-view.core';
import { usePlayerNames } from '@site/lib/player-name.hook';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface VictoryScreenProps {
  readonly cache: GameCache;
  readonly isRematchPending: boolean;
  readonly hasRematchFailed: boolean;
  readonly onShowBoard: () => void;
  readonly onRematch: (step: RematchStep) => void;
}

// @FollowsBlueprint organism-presentational
export function VictoryScreen({
  cache,
  isRematchPending,
  hasRematchFailed,
  onShowBoard,
  onRematch,
}: VictoryScreenProps) {
  const { t } = useTranslation('game');
  const [isGrouping, setIsGrouping] = useState(false);
  const rematch = selectRematchStep(cache);
  const isRematchOffered = rematch !== 'none';
  const canKeepGroup = selectOwnSeat(cache.view) !== null;
  const nameOf = usePlayerNames(cache.table);
  const { view } = cache;
  const ranked = rankSeats(projectPanels(cache), view.winner);
  const winner = ranked.find((panel) => panel.seat === view.winner) ?? ranked[0];
  const paint = winner === undefined ? null : paintPlayerColour(winner.colour);
  const length = measureGameLength(view);
  const isRush = length.unit === 'rolls';
  const minutes = countMinutes(measureRecordedSeconds(cache.log));

  return (
    <div className="bg-paper flex h-full flex-col gap-2 p-2 pb-safe sm:mx-auto sm:w-full sm:max-w-md">
      <div className="flex shrink-0 flex-col items-center gap-1 pt-4">
        <span className="relative flex h-32 w-32 items-center justify-center">
          <GameIcon concept="ui.winner" size={128} className="text-gold absolute inset-0" />
          {paint === null ? null : (
            <span className="relative">
              <ColourDisc fill={paint.body} ink={paint.ink} size={56} />
            </span>
          )}
        </span>
        <h1 className="font-display text-3xl">
          {winner === undefined ? '' : t('victory.wins', { name: nameOf(winner.seat) })}
        </h1>
        <p className="text-ink-soft flex items-center gap-1 text-sm">
          <GameIcon concept={isRush ? 'ui.mode-rush' : 'ui.mode-classic'} size={16} />
          {t('victory.minutes', { count: minutes })}
          <span aria-hidden="true">·</span>
          {isRush
            ? t('victory.rolls', { count: length.count })
            : t('victory.turns', { count: length.count })}
        </p>
      </div>
      <ol className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto">
        {ranked.map((panel, index) => (
          <ScoreRow
            key={panel.seat}
            rank={index + 1}
            name={nameOf(panel.seat)}
            colour={panel.colour}
            points={panel.points}
            settlementsBuilt={countBuildings(view, panel.seat, 'settlement')}
            citiesBuilt={countBuildings(view, panel.seat, 'city')}
            hasLongestRoad={panel.hasLongestRoad}
            hasLargestArmy={panel.hasLargestArmy}
            isWinner={panel.seat === view.winner}
          />
        ))}
      </ol>
      <div className="flex shrink-0 justify-between gap-2">
        <IconButton
          concept="ui.home"
          label={t('victory.home')}
          size="square"
          onPress={() => navigateTo({ name: 'home' })}
        />
        <IconButton
          concept="marker.look"
          label={t('victory.board')}
          size="square"
          onPress={onShowBoard}
        />
        <IconButton
          concept="ui.statistics"
          label={t('victory.statistics')}
          size="square"
          onPress={() => navigateTo({ name: 'statistics', code: cache.code })}
        />
        <IconButton
          concept="ui.replay"
          label={t('victory.replay')}
          size="square"
          onPress={() => navigateTo({ name: 'replay', code: cache.code })}
        />
      </div>
      {canKeepGroup ? (
        <TableButton tone="plain" size="wide" onPress={() => setIsGrouping(true)}>
          <GameIcon concept="ui.groups" size={22} />
          <span className="truncate">{t('victory.keepGroup')}</span>
        </TableButton>
      ) : null}
      {hasRematchFailed ? (
        <p className="text-no text-center text-sm">{t('victory.rematchFailed')}</p>
      ) : null}
      {isRematchOffered ? (
        <TableButton
          tone="primary"
          size="wide"
          isDisabled={rematch === 'wait' || isRematchPending}
          onPress={() => onRematch(rematch)}
        >
          <GameIcon concept={rematch === 'wait' ? 'ui.waiting' : 'ui.rematch'} size={22} />
          {rematch === 'join' ? t('victory.joinRematch') : t('victory.rematch')}
        </TableButton>
      ) : null}
      {isGrouping ? (
        <SheetPanel label={t('victory.keepGroup')} onDismiss={() => setIsGrouping(false)}>
          <CreateGroupForm
            fromGame={cache.code}
            onCreated={(groupId) => navigateTo({ name: 'group', groupId })}
          />
        </SheetPanel>
      ) : null}
    </div>
  );
}
