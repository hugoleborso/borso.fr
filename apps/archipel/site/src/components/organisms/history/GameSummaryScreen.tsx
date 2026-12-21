import { PaperButton } from '@site/components/atoms/history/PaperButton';
import { SeatDisc } from '@site/components/atoms/history/SeatDisc';
import { KeyMomentRow } from '@site/components/molecules/history/KeyMomentRow';
import { ScreenHeader } from '@site/components/molecules/history/ScreenHeader';
import { CreateGroupForm } from '@site/components/organisms/groups/CreateGroupForm';
import { listSeatColours } from '@site/components/organisms/replay/replay-view.core';
import { countMinutes } from '@site/lib/history/history-format.utils';
import { useGameStatistics } from '@site/lib/history/history.queries';
import { useMomentLabel } from '@site/lib/history/moment-label.hook';
import type { ShareOutcome } from '@site/lib/game-labels.core';
import { composeScreenPath } from '@site/lib/navigation.core';
import { useSeatName } from '@site/lib/player-name.hook';
import { shareLink } from '@site/lib/share.adapter';
import { ChartColumn, Crown, Play, Share2, Users } from 'lucide-react';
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
  const winner =
    answer === undefined
      ? null
      : describeWinner(answer.seats, answer.statistics.winner, answer.statistics.finalPoints);
  const share = async () => {
    const url = `${window.location.origin}${composeScreenPath({ name: 'game-summary', code })}`;
    setShared(await shareLink({ title: t('summary.shareTitle'), url }));
  };
  return (
    <main className="bg-parchment text-ink pt-safe pb-safe flex min-h-svh flex-col gap-2 px-2">
      <ScreenHeader
        title={answer === undefined ? t('summary.title') : labelMoment(answer.finishedAt)}
        backLabel={t('back')}
        onBack={onBack}
        action={
          <>
            <PaperButton label={t('summary.makeGroup')} onClick={() => setIsGrouping(!isGrouping)}>
              <Users aria-hidden="true" className="size-5" />
            </PaperButton>
            <PaperButton label={t('summary.share')} onClick={() => void share()}>
              <Share2 aria-hidden="true" className="size-5" />
            </PaperButton>
          </>
        }
      />
      {shared === null ? null : (
        <p className="text-ink-soft text-center text-sm" role="status">
          {t(SHARE_OUTCOME_KEY[shared])}
        </p>
      )}
      {isGrouping ? <CreateGroupForm fromGame={code} onCreated={onOpenGroup} /> : null}
      {statistics.isError ? (
        <div role="alert" className="flex flex-col items-center gap-2 py-8 text-center">
          <p>{t('stats.failed')}</p>
          <PaperButton label={t('retry')} width="wide" onClick={() => void statistics.refetch()}>
            {t('retry')}
          </PaperButton>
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
                <span className="font-display min-w-0 flex-1 truncate text-lg">
                  {t('summary.winner', { name: nameSeat(winner), count: winner.points })}
                </span>
              </>
            )}
            <span className="font-display text-ink-soft shrink-0 text-sm">
              {t('stats.minutes', { count: countMinutes(answer.statistics.durationSeconds) })}
            </span>
          </p>
          <h2 className="font-display text-ink-soft text-sm">{t('summary.keyMoments')}</h2>
          <ul className="flex flex-col gap-1.5">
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
      <div className="mt-auto flex gap-2 pt-2 pb-2">
        <PaperButton label={t('summary.statistics')} width="wide" onClick={onOpenStatistics}>
          <ChartColumn aria-hidden="true" className="size-5" />
          <span className="font-display">{t('summary.statistics')}</span>
        </PaperButton>
        <PaperButton label={t('summary.replay')} width="wide" tone="go" onClick={onOpenReplay}>
          <Play aria-hidden="true" className="size-5" />
          {t('summary.replay')}
        </PaperButton>
      </div>
    </main>
  );
}
