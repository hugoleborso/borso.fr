import type { Action } from '@domain/action.types';
import type { ProgressCardKind } from '@domain/cities/cities.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { LogSeat } from '@site/lib/log-line.core';
import { AbsenceSheet } from '@site/components/organisms/AbsenceSheet';
import { FailedSendNotice } from '@site/components/atoms/FailedSendNotice';
import { BankRow } from '@site/components/organisms/BankRow';
import { GameSheets, type OpenSheet } from '@site/components/organisms/GameSheets';
import { useAbsencePanel } from '@site/lib/absence-panel.hook';
import type { BuildChoice } from '@site/lib/build-choices.core';
import { projectProgressCards } from '@site/lib/cities-screen.core';
import { projectDevelopmentCards } from '@site/lib/development-cards.core';
import type { FailedSend } from '@site/lib/failed-send.hook';
import type { GameCache } from '@site/lib/game-cache.core';
import { countOwnPanel, type PanelState } from '@site/lib/game-screen.core';
import type { LogEntry } from '@site/lib/log-entries.core';
import { navigateTo } from '@site/lib/navigation.store';
import { useResumeSeat, useSendReaction } from '@site/lib/queries/game.queries';
import { useTranslation } from 'react-i18next';

interface GameScreenSheetsProps {
  readonly cache: GameCache;
  readonly token: string | null;
  readonly ownPanel: PanelState | null;
  readonly isBankShown: boolean;
  readonly canOpenBuild: boolean;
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
  const isAway = ownPanel?.isTakenOver === true;
  const absence = useAbsencePanel(cache.absence, isAway);
  if (ownPanel !== null && absence.isOpen) {
    return (
      <AbsenceSheet
        summary={absence.summary}
        colour={ownPanel.colour}
        resumeStatus={resumeSeat.status}
        onResume={() => {
          absence.answer();
          if (isAway) resumeSeat.mutate();
        }}
      />
    );
  }
  return (
    <>
      <GameSheets
        sheet={props.sheet}
        developmentCards={projectDevelopmentCards(view)}
        progressCards={projectProgressCards(view)}
        logLines={props.logLines}
        reactions={cache.reactions}
        ownPanel={countOwnPanel(ownPanel, view)}
        bank={props.isBankShown ? <BankRow view={view} /> : null}
        canOpenBuild={props.canOpenBuild}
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
      />
      {failure.isShown ? <FailedSendNotice /> : null}
    </>
  );
}
