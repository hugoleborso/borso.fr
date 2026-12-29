import { ActionRow } from '@site/components/atoms/ActionRow';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { TableButton } from '@site/components/atoms/TableButton';
import { PageShell } from '@site/components/atoms/PageShell';
import { SheetPanel } from '@site/components/atoms/SheetPanel';
import { ScoreRow } from '@site/components/molecules/ScoreRow';
import { SeatFace } from '@site/components/molecules/SeatFace';
import { CreateGroupForm } from '@site/components/organisms/groups/CreateGroupForm';
import type { GameCache } from '@site/lib/game-cache.core';
import {
  countBuildings,
  projectPanels,
  rankSeats,
  selectOwnSeat,
} from '@site/lib/game-screen.core';
import { type RematchStep, selectRematchStep } from '@site/lib/rematch-step.core';
import { navigateTo } from '@site/lib/navigation.store';
import { measureGameLength } from '@site/lib/rush-screen.core';
import { countMinutes } from '@site/lib/history/history-format.utils';
import { measureRecordedSeconds } from '@domain/views/record-view.core';
import { usePlayerNames } from '@site/lib/player-name.hook';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface VictoryScreenProps {
  readonly cache: GameCache;
  readonly isRematchPending: boolean;
  readonly hasRematchFailed: boolean;
  readonly onRematch: (step: RematchStep) => void;
}

const CROWN_SIZE = 128;
const ROBOT_IN_THE_CROWN = { size: 56, drop: 0 } as const;
const PERSON_UNDER_THE_CROWN = { size: 44, drop: 22 } as const;

// @FollowsBlueprint organism-presentational
export function VictoryScreen({
  cache,
  isRematchPending,
  hasRematchFailed,
  onRematch,
}: VictoryScreenProps) {
  const { t } = useTranslation('game');
  const [isGrouping, setIsGrouping] = useState(false);
  const rematch = selectRematchStep(cache);
  const isRematchOffered = rematch !== 'none';
  const canKeepGroup = selectOwnSeat(cache.view) !== null;
  const keptGroupId = cache.groupId;
  const nameOf = usePlayerNames(cache.table);
  const { view } = cache;
  const ranked = rankSeats(projectPanels(cache), view.winner);
  const winner = ranked.find((panel) => panel.seat === view.winner) ?? ranked[0];
  const isRobot = winner !== undefined && winner.botLevel !== null;
  const face = isRobot ? ROBOT_IN_THE_CROWN : PERSON_UNDER_THE_CROWN;
  const length = measureGameLength(view);
  const isRush = length.unit === 'rolls';
  const minutes = countMinutes(measureRecordedSeconds(cache.log));

  return (
    <PageShell>
      <div className="flex shrink-0 flex-col items-center gap-1 pt-2">
        <span className="relative flex h-32 w-32 items-center justify-center">
          <GameIcon concept="ui.winner" size={CROWN_SIZE} className="text-sun absolute inset-0" />
          {winner === undefined ? null : (
            <span className="relative" style={{ top: face.drop }}>
              <SeatFace colour={winner.colour} isBot={isRobot} size={face.size} />
            </span>
          )}
        </span>
        <h1 className="font-display text-headline text-center wrap-anywhere">
          {winner === undefined ? '' : t('victory.wins', { name: nameOf(winner.seat) })}
        </h1>
        <p className="text-ink-soft text-label flex items-center gap-1">
          <GameIcon concept={isRush ? 'ui.mode-rush' : 'ui.mode-classic'} size={16} />
          {t('victory.minutes', { count: minutes })}
          <span aria-hidden="true">·</span>
          {isRush
            ? t('victory.rolls', { count: length.count })
            : t('victory.turns', { count: length.count })}
        </p>
      </div>
      <ol
        // eslint-disable-next-line borso/no-vertical-scroll-container -- the one list of the screen, the final scores
        className="flex min-h-0 flex-1 flex-col gap-[5px] overflow-y-auto"
      >
        {ranked.map((panel, index) => (
          <ScoreRow
            key={panel.seat}
            rank={index + 1}
            name={nameOf(panel.seat)}
            colour={panel.colour}
            isBot={panel.botLevel !== null}
            points={panel.points}
            settlementsBuilt={countBuildings(view, panel.seat, 'settlement')}
            citiesBuilt={countBuildings(view, panel.seat, 'city')}
            hasLongestRoad={panel.hasLongestRoad}
            hasLargestArmy={panel.hasLargestArmy}
            isWinner={panel.seat === view.winner}
          />
        ))}
      </ol>
      <ActionRow>
        <TableButton
          tone="paper"
          size="block"
          label={t('victory.home')}
          onPress={() => navigateTo({ name: 'home' })}
        >
          <GameIcon concept="ui.home" size={22} />
        </TableButton>
        <TableButton
          tone="paper"
          size="block"
          label={t('victory.statistics')}
          onPress={() => navigateTo({ name: 'statistics', code: cache.code })}
        >
          <GameIcon concept="ui.statistics" size={22} />
        </TableButton>
        {canKeepGroup && keptGroupId !== null ? (
          <TableButton
            tone="paper"
            size="bar"
            onPress={() => navigateTo({ name: 'group', groupId: keptGroupId })}
          >
            <GameIcon concept="ui.groups" size={20} />
            <span className="truncate text-[min(1em,4.4444vw)]">{t('victory.openGroup')}</span>
          </TableButton>
        ) : null}
        {canKeepGroup && keptGroupId === null ? (
          <TableButton tone="paper" size="bar" onPress={() => setIsGrouping(true)}>
            <GameIcon concept="ui.groups" size={20} />
            <span className="truncate text-[min(1em,4.4444vw)]">{t('victory.keepGroup')}</span>
          </TableButton>
        ) : null}
      </ActionRow>
      {hasRematchFailed ? (
        <p role="alert" className="text-no text-center text-sm">
          {t('victory.rematchFailed')}
        </p>
      ) : null}
      {isRematchOffered ? (
        <TableButton
          tone="primary"
          size="action"
          isDisabled={rematch === 'wait'}
          isBusy={isRematchPending}
          onPress={() => onRematch(rematch)}
        >
          <GameIcon concept={rematch === 'wait' ? 'ui.waiting' : 'ui.rematch'} size={22} />
          {rematch === 'join' ? t('victory.joinRematch') : t('victory.rematch')}
        </TableButton>
      ) : null}
      {isGrouping && keptGroupId === null ? (
        <SheetPanel
          dim="light"
          label={t('victory.keepGroup')}
          onDismiss={() => setIsGrouping(false)}
        >
          <CreateGroupForm
            fromGame={cache.code}
            onCreated={(groupId) => navigateTo({ name: 'group', groupId })}
          />
        </SheetPanel>
      ) : null}
    </PageShell>
  );
}
