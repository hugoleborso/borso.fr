import { ActionRow } from '@site/components/atoms/ActionRow';
import { PageShell } from '@site/components/atoms/PageShell';
import { SheetPanel } from '@site/components/atoms/SheetPanel';
import { TableButton } from '@site/components/atoms/TableButton';
import { SeatDisc } from '@site/components/atoms/history/SeatDisc';
import { KeyMomentRow } from '@site/components/molecules/history/KeyMomentRow';
import { IconButton } from '@site/components/molecules/IconButton';
import { ScreenHeader } from '@site/components/molecules/ScreenHeader';
import { CreateGroupForm } from '@site/components/organisms/groups/CreateGroupForm';
import { listSeatColours } from '@site/components/organisms/replay/replay-view.core';
import { countMinutes } from '@site/lib/history/history-format.utils';
import { useGameStatistics } from '@site/lib/history/history.queries';
import { useMomentLabel } from '@site/lib/history/moment-label.hook';
import type { ShareOutcome } from '@site/lib/game-labels.core';
import { composeScreenPath } from '@site/lib/navigation.core';
import { useSeatName } from '@site/lib/player-name.hook';
import { shareLink } from '@site/lib/share.adapter';
import { ChartColumn, Crown, Play } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FinalBoard } from './FinalBoard';
import { describeWinner, listMomentLines } from './summary-view.core';

interface GameSummaryScreenProps {
  readonly code: string;
  readonly onBack: () => void;
  readonly onOpenStatistics: () => void;
  readonly onOpenReplay: () => void;
  readonly onOpenGroup: (groupId: string) => void;
}

const SHARE_OUTCOME_KEY = {
  shared: 'summary.shared',
  copied: 'summary.copied',
  failed: 'summary.shareFailed',
} as const satisfies Record<ShareOutcome, string>;

// @FollowsBlueprint organism-query-owning
export function GameSummaryScreen({
  code,
  onBack,
  onOpenStatistics,
  onOpenReplay,
  onOpenGroup,
}: GameSummaryScreenProps) {
  const { t } = useTranslation('history');
  const statistics = useGameStatistics(code);
  const labelMoment = useMomentLabel();
  const nameSeat = useSeatName();
  const [isGrouping, setIsGrouping] = useState(false);
  const [shared, setShared] = useState<ShareOutcome | null>(null);
  const answer = statistics.data;
  const keptGroupId = answer?.groupId ?? null;
  const groupOffer = answer?.groupOffer ?? null;
  const canMakeGroup = groupOffer === 'make';
  const canOpenGroup = groupOffer === 'open';
  const showsGroupForm = isGrouping && canMakeGroup;
  const winner =
    answer === undefined
      ? null
      : describeWinner(answer.seats, answer.statistics.winner, answer.statistics.finalPoints);
  const share = async () => {
    const url = `${window.location.origin}${composeScreenPath({ name: 'game-summary', code })}`;
    setShared(await shareLink({ title: t('summary.shareTitle'), url }));
  };
  return (
    <PageShell>
      <ScreenHeader
        title={answer === undefined ? t('summary.title') : labelMoment(answer.finishedAt)}
        backLabel={t('back')}
        onBack={onBack}
        aside={
          <>
            {canMakeGroup ? (
              <IconButton
                concept="ui.groups"
                label={t('summary.makeGroup')}
                tone="paper"
                iconSize={20}
                onPress={() => setIsGrouping(true)}
              />
            ) : null}
            {canOpenGroup && keptGroupId !== null ? (
              <IconButton
                concept="ui.groups"
                label={t('summary.openGroup')}
                tone="paper"
                iconSize={20}
                onPress={() => onOpenGroup(keptGroupId)}
              />
            ) : null}
            <IconButton
              concept="ui.share"
              label={t('summary.share')}
              tone="paper"
              iconSize={20}
              onPress={() => void share()}
            />
          </>
        }
      />
      {shared === null ? null : (
        <p className="text-ink-soft text-center text-sm" role="status">
          {t(SHARE_OUTCOME_KEY[shared])}
        </p>
      )}
      {statistics.isError ? (
        <div
          role="alert"
          className="flex flex-col items-center gap-2 py-8 text-center text-balance"
        >
          <p>{t('stats.failed')}</p>
          <TableButton tone="paper" size="bar" onPress={() => void statistics.refetch()}>
            {t('retry')}
          </TableButton>
        </div>
      ) : null}
      {answer === undefined ? null : (
        <>
          <FinalBoard code={code} seatColours={listSeatColours(answer.seats)} />
          <p className="flex min-h-11 items-center gap-2">
            <Crown aria-hidden="true" className="text-gold-deep size-5 shrink-0" />
            {winner === null ? (
              <span className="font-display flex-1">{t('summary.noWinner')}</span>
            ) : (
              <>
                <SeatDisc nickname={winner.nickname} colour={winner.colour} isBot={winner.isBot} />
                <span className="font-display line-clamp-2 min-w-0 flex-1 text-base leading-5 wrap-anywhere">
                  {nameSeat(winner)}
                </span>
                <span className="font-display shrink-0">
                  {t('summary.winnerPoints', { count: winner.points })}
                </span>
              </>
            )}
            <span className="font-display text-ink-soft shrink-0 text-sm">
              {t('stats.minutes', { count: countMinutes(answer.statistics.durationSeconds) })}
            </span>
          </p>
          <h2 className="text-ink-soft text-label">{t('summary.keyMoments')}</h2>
          <ul
            // eslint-disable-next-line borso/no-vertical-scroll-container -- the one list of the summary, its key moments
            className="relative flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto"
          >
            {listMomentLines(answer.seats, answer.statistics.keyMoments).map((moment) => (
              <KeyMomentRow
                key={`${moment.revision}-${moment.kind}`}
                turn={moment.turn}
                kind={moment.kind}
                name={nameSeat(moment)}
                colour={moment.colour}
              />
            ))}
          </ul>
        </>
      )}
      {statistics.isPending ? (
        <p className="text-ink-soft py-8 text-center" aria-busy="true">
          {t('loading')}
        </p>
      ) : null}
      <ActionRow>
        <TableButton
          tone="paper"
          size="bar"
          label={t('summary.statistics')}
          onPress={onOpenStatistics}
        >
          <ChartColumn aria-hidden="true" className="size-5 shrink-0" />
          <span className="truncate">{t('summary.statistics')}</span>
        </TableButton>
        <TableButton
          tone="primary"
          size="action"
          label={t('summary.replay')}
          onPress={onOpenReplay}
        >
          <Play aria-hidden="true" className="size-[22px] shrink-0" />
          <span className="truncate">{t('summary.replay')}</span>
        </TableButton>
      </ActionRow>
      {showsGroupForm ? (
        <SheetPanel
          dim="light"
          label={t('summary.makeGroup')}
          reach="screen"
          onDismiss={() => setIsGrouping(false)}
        >
          <CreateGroupForm fromGame={code} onCreated={onOpenGroup} />
        </SheetPanel>
      ) : null}
    </PageShell>
  );
}
