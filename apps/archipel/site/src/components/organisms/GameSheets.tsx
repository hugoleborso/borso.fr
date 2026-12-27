import type { DevelopmentCardPlay } from '@domain/action.types';
import type { ProgressCardKind, ProgressCardPlay } from '@domain/cities/cities.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { Reaction } from '@domain/views/live-message.types';
import type { MutationStatus } from '@tanstack/react-query';
import { ColourDisc } from '@site/components/atoms/ColourDisc';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { SheetPanel } from '@site/components/atoms/SheetPanel';
import { TableButton } from '@site/components/atoms/TableButton';
import { LogLine } from '@site/components/molecules/LogLine';
import { IconButton } from '@site/components/molecules/IconButton';
import type { LogSeat } from '@site/components/molecules/LogLine';
import { ReactionWheel } from '@site/components/molecules/ReactionWheel';
import { SeatDetail } from '@site/components/molecules/SeatDetail';
import { DevelopmentCardSheet } from '@site/components/organisms/DevelopmentCardSheet';
import { ProgressCardSheet } from '@site/components/organisms/cities/ProgressCardSheet';
import { LogSheet } from '@site/components/organisms/LogSheet';
import type { ProgressCardState } from '@site/lib/cities-screen.core';
import type { DevelopmentCardState } from '@site/lib/development-cards.core';
import { selectReactionLabelKey } from '@site/lib/game-labels.core';
import type { PanelState } from '@site/lib/game-screen.core';
import type { HeardReaction } from '@site/lib/game-cache.core';
import type { LogEntry } from '@site/lib/log-entries.core';
import type { SeatPaint } from '@site/styles/player-colours.utils';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

export type OpenSheet =
  | 'menu'
  | 'log'
  | 'development'
  | 'progress'
  | 'reactions'
  | 'own-seat'
  | null;

interface GameSheetsProps {
  readonly sheet: OpenSheet;
  readonly developmentCards: readonly DevelopmentCardState[];
  readonly progressCards: readonly ProgressCardState[];
  readonly logLines: readonly LogEntry[];
  readonly reactions: readonly HeardReaction[];
  readonly awayLines: readonly LogEntry[];
  readonly ownPanel: PanelState | null;
  readonly ownPaint: SeatPaint | null;
  readonly bank: ReactNode;
  readonly shouldOfferResume: boolean;
  readonly timeAway: ReactNode;
  readonly resumeStatus: MutationStatus;
  readonly nameOf: (seat: SeatIndex) => string;
  readonly seatOf: (seat: SeatIndex) => LogSeat | null;
  readonly sentenceOf: (line: LogEntry) => string;
  readonly logTitle: string;
  readonly onOpen: (sheet: OpenSheet) => void;
  readonly onPlayDevelopment: (card: DevelopmentCardPlay) => void;
  readonly onPlayProgress: (card: ProgressCardPlay) => void;
  readonly onAimProgress: (kind: ProgressCardKind) => void;
  readonly onReact: (reaction: Reaction) => void;
  readonly onGoHome: () => void;
  readonly onResume: () => void;
}

const RESUME_LOG_LINES = 4;

// @FollowsBlueprint organism-presentational
export function GameSheets(props: GameSheetsProps) {
  const { t } = useTranslation('game');
  const { t: translateLobby } = useTranslation('lobby');
  const { sheet, ownPanel, ownPaint } = props;
  const close = () => props.onOpen(null);
  const isLogOpen = sheet === 'log';
  const isResumeShown = props.shouldOfferResume && !isLogOpen;
  const hasResumeFailed = props.resumeStatus === 'error';
  const shown = props.shouldOfferResume ? null : sheet;
  const isDevelopmentOpen = shown === 'development';
  const isProgressOpen = shown === 'progress';
  const isMenuOpen = shown === 'menu';
  const isOwnSeatOpen = shown === 'own-seat';
  const isReactionWheelOpen = shown === 'reactions';
  return (
    <>
      {isProgressOpen ? (
        <ProgressCardSheet
          cards={props.progressCards}
          seatOf={props.seatOf}
          onPlay={props.onPlayProgress}
          onAim={props.onAimProgress}
          onDismiss={close}
        />
      ) : null}
      {isDevelopmentOpen ? (
        <DevelopmentCardSheet
          cards={props.developmentCards}
          onPlay={props.onPlayDevelopment}
          onDismiss={close}
        />
      ) : null}
      {isLogOpen ? (
        <LogSheet
          entries={props.logLines}
          reactions={props.reactions}
          ownColour={ownPanel?.colour ?? null}
          seatOf={props.seatOf}
          sentenceOf={props.sentenceOf}
          onDismiss={close}
        />
      ) : null}
      {isMenuOpen ? (
        <SheetPanel dim="light" label={t('menu.title')} onDismiss={close}>
          <div className="flex justify-center gap-4">
            <IconButton
              concept="marker.log"
              label={props.logTitle}
              size="tile"
              iconSize={28}
              onPress={() => props.onOpen('log')}
            />
            <IconButton
              concept="ui.home"
              label={t('menu.home')}
              size="tile"
              iconSize={28}
              onPress={props.onGoHome}
            />
          </div>
        </SheetPanel>
      ) : null}
      {isOwnSeatOpen && ownPanel !== null ? (
        <SheetPanel dim="light" label={t('panel.ownTitle')} onDismiss={close}>
          <SeatDetail panel={ownPanel} name={props.nameOf(ownPanel.seat)} />
          {props.bank}
        </SheetPanel>
      ) : null}
      {isReactionWheelOpen ? (
        <SheetPanel dim="strong" label={t('reaction.open')} onDismiss={close}>
          <div className="flex h-60 items-center justify-center">
            <ReactionWheel
              labelOf={(reaction) => t(selectReactionLabelKey(reaction))}
              onReact={props.onReact}
              centre={
                <IconButton
                  concept="marker.refuse"
                  label={t('reaction.close')}
                  size="round"
                  onPress={close}
                />
              }
            />
          </div>
        </SheetPanel>
      ) : null}
      {isResumeShown ? (
        <SheetPanel dim="deep" label={t('resume.title')}>
          <div className="flex items-center gap-3">
            <GameIcon concept="marker.bot" size={40} />
            <GameIcon concept="ui.next" size={24} />
            {ownPaint === null ? null : (
              <ColourDisc fill={ownPaint.body} ink={ownPaint.ink} size={44} />
            )}
            {props.timeAway === null ? null : (
              <span className="ml-auto flex items-center gap-1 text-lg tabular-nums">
                <GameIcon concept="marker.clock" size={22} />
                {props.timeAway}
              </span>
            )}
          </div>
          <ul className="flex flex-col gap-1.5">
            {props.awayLines.slice(0, RESUME_LOG_LINES).map((entry) => (
              <li key={entry.key}>
                <LogLine
                  actor={entry.seat === null ? null : props.seatOf(entry.seat)}
                  parts={entry.parts}
                  seatOf={props.seatOf}
                  sentence={props.sentenceOf(entry)}
                  isRefusal={entry.refusal !== null}
                />
              </li>
            ))}
          </ul>
          {hasResumeFailed ? (
            <p role="alert" className="text-no text-sm">
              {translateLobby('failed')}
            </p>
          ) : null}
          <div className="flex gap-2">
            <IconButton
              concept="marker.log"
              label={props.logTitle}
              size="square"
              onPress={() => props.onOpen('log')}
            />
            <TableButton
              tone="go"
              size="wide"
              className="flex-1"
              isDisabled={props.resumeStatus === 'pending'}
              onPress={props.onResume}
              label={t('resume.button')}
            >
              <GameIcon concept="ui.resume" size={24} />
              <GameIcon concept="marker.accept" size={22} />
            </TableButton>
          </div>
        </SheetPanel>
      ) : null}
    </>
  );
}
