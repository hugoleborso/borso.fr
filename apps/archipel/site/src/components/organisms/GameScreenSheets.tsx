import type { Action } from '@domain/action.types';
import type { ProgressCardKind } from '@domain/cities/cities.types';
import type { SeatIndex } from '@domain/game-settings.types';
import { TimeSince } from '@site/components/atoms/RunningClock';
import type { LogSeat } from '@site/components/molecules/LogLine';
import { FailedSendNotice } from '@site/components/atoms/FailedSendNotice';
import { BankRow } from '@site/components/organisms/BankRow';
import { GameSheets, type OpenSheet } from '@site/components/organisms/GameSheets';
import { listAwayEntries } from '@site/lib/away-entries.core';
import type { BuildChoice } from '@site/lib/build-choices.core';
import { projectProgressCards } from '@site/lib/cities-screen.core';
import { projectDevelopmentCards } from '@site/lib/development-cards.core';
import type { FailedSend } from '@site/lib/failed-send.hook';
import type { GameCache } from '@site/lib/game-cache.core';
import { countOwnPanel, type PanelState } from '@site/lib/game-screen.core';
import type { LogEntry } from '@site/lib/log-entries.core';
import { navigateTo } from '@site/lib/navigation.store';
import { useResumeSeat, useSendReaction } from '@site/lib/queries/game.queries';
import { selectAwaySince } from '@site/lib/turn-clock.core';
import type { SeatPaint } from '@site/styles/player-colours.utils';
import { useTranslation } from 'react-i18next';

interface GameScreenSheetsProps {
  readonly cache: GameCache;
  readonly token: string | null;
  readonly ownPanel: PanelState | null;
  readonly ownPaint: SeatPaint | null;
  readonly isBankShown: boolean;
  readonly sheet: OpenSheet;
  readonly failure: FailedSend;
  readonly logLines: readonly LogEntry[];
  readonly nameOf: (seat: SeatIndex) => string;
  readonly seatOf: (seat: SeatIndex) => LogSeat | null;
  readonly sentenceOf: (line: LogEntry) => string;
  readonly onOpen: (sheet: OpenSheet) => void;
  readonly onPlayCard: (action: Action, nextBuild: BuildChoice | null) => void;
  readonly onAimProgress: (kind: ProgressCardKind) => void;
}

// @FollowsBlueprint organism-query-owning
export function GameScreenSheets(props: GameScreenSheetsProps) {
  const { t } = useTranslation('log');
  const { cache, token, ownPanel, failure, onOpen, onPlayCard } = props;
  const { view } = cache;
  const sendReaction = useSendReaction(cache.code, token, failure.show);
  const resumeSeat = useResumeSeat(cache.code, token);
  const awaySince = selectAwaySince(view);
  return (
    <>
      <GameSheets
        sheet={props.sheet}
        developmentCards={projectDevelopmentCards(view)}
        progressCards={projectProgressCards(view)}
        logLines={props.logLines}
        reactions={cache.reactions}
        awayLines={listAwayEntries(cache.log, ownPanel?.seat ?? null)}
        ownPanel={countOwnPanel(ownPanel, view)}
        ownPaint={props.ownPaint}
        bank={props.isBankShown ? <BankRow view={view} /> : null}
        shouldOfferResume={ownPanel?.isTakenOver === true}
        timeAway={awaySince === null ? null : <TimeSince since={awaySince} />}
        isResuming={resumeSeat.isPending}
        hasResumeFailed={resumeSeat.isError}
        nameOf={props.nameOf}
        seatOf={props.seatOf}
        sentenceOf={props.sentenceOf}
        logTitle={t('title')}
        onOpen={onOpen}
        onPlayDevelopment={(card) =>
          onPlayCard(
            { type: 'play-development-card', card },
            card.kind === 'road-building' ? 'road' : null,
          )
        }
        onPlayProgress={(card) =>
          onPlayCard(
            { type: 'play-progress-card', card },
            card.kind === 'free-roads' ? 'road' : null,
          )
        }
        onAimProgress={props.onAimProgress}
        onReact={(reaction) => {
          failure.clear();
          sendReaction.mutate(reaction);
          onOpen(null);
        }}
        onGoHome={() => navigateTo({ name: 'home' })}
        onResume={() => resumeSeat.mutate()}
      />
      {failure.isShown ? <FailedSendNotice /> : null}
    </>
  );
}
