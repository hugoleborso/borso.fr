import type { HandCardCounts } from '@domain/board/board.types';
import type { PlayerColour } from '@domain/game-settings.types';
import type { AbsenceSummary } from '@domain/views/live-message.types';
import { AbsenceRow } from '@site/components/atoms/AbsenceRow';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { RobotFace } from '@site/components/atoms/RobotFace';
import { SheetPanel } from '@site/components/atoms/SheetPanel';
import { TableButton } from '@site/components/atoms/TableButton';
import { ConceptIcon } from '@site/components/molecules/ConceptIcon';
import { CountedCards } from '@site/components/molecules/CountedCards';
import { BUILT_CONCEPTS, projectAbsence } from '@site/lib/absence-sheet.core';
import { selectBuiltLabelKey, selectTakeoverLabelKey } from '@site/lib/game-labels.core';
import type { MutationStatus } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

interface AbsenceSheetProps {
  readonly summary: AbsenceSummary | null;
  readonly colour: PlayerColour;
  readonly resumeStatus: MutationStatus;
  readonly onResume: () => void;
}

const FACE_SIZE = 58;
const PIECE_SIZE = 36;
const CROWDED_PIECE_SIZE = 30;
const MOST_LARGE_PIECES = 4;
const ARROW_SIZE = 18;

// @FollowsBlueprint organism-presentational
export function AbsenceSheet({ summary, colour, resumeStatus, onResume }: AbsenceSheetProps) {
  const { t } = useTranslation('game');
  const { t: translateLobby } = useTranslation('lobby');
  const { turns, reason, dice, received, stolen, built, points, isCounted } =
    projectAbsence(summary);
  const title = turns === null ? t('resume.title') : t('resume.titleOfTurns', { turns });
  const hasResumeFailed = resumeStatus === 'error';
  const cards = (shown: HandCardCounts) => <CountedCards cards={shown} isCounted={isCounted} />;
  return (
    <div className="contents landscape:max-lg:[--sheet-width:44rem]">
      <SheetPanel dim="medium" label={title} hasGrip={false}>
        <div className="flex flex-col gap-3 short:gap-2 landscape:max-lg:grid landscape:max-lg:grid-cols-2 landscape:max-lg:items-center">
          <header className="flex items-center gap-3.5 pt-2.5">
            <RobotFace colour={colour} size={FACE_SIZE} className="shrink-0" />
            <div className="flex min-w-0 flex-col gap-1">
              <h2
                className={clsx(
                  'font-display leading-[1.1]',
                  turns === null ? 'text-[1.3125rem]' : 'text-2xl',
                )}
              >
                {title}
              </h2>
              {reason === null ? null : (
                <p className="text-ink-soft text-row">{t(selectTakeoverLabelKey(reason))}</p>
              )}
            </div>
          </header>
          <ul className="grid gap-2 short:gap-1.5 empty:hidden landscape:max-lg:order-last landscape:max-lg:col-span-2 landscape:max-lg:grid-cols-2">
            {dice === null ? null : (
              <AbsenceRow label={t('resume.dice')}>{dice.join(' + ')}</AbsenceRow>
            )}
            {received === null ? null : (
              <AbsenceRow label={t('resume.received')}>{cards(received)}</AbsenceRow>
            )}
            {stolen === null ? null : (
              <AbsenceRow label={t('resume.stolen')}>{cards(stolen)}</AbsenceRow>
            )}
            {built === null ? null : (
              <AbsenceRow label={t('resume.built')}>
                {built.map(({ piece, count }) => (
                  <span
                    key={piece}
                    role="img"
                    aria-label={t('hand.card', { card: t(selectBuiltLabelKey(piece)), count })}
                    className="flex items-center text-base"
                    data-built={piece}
                  >
                    <ConceptIcon
                      concept={BUILT_CONCEPTS[piece]}
                      colour={colour}
                      size={built.length > MOST_LARGE_PIECES ? CROWDED_PIECE_SIZE : PIECE_SIZE}
                    />
                    {count}
                  </span>
                ))}
              </AbsenceRow>
            )}
            {points === null ? null : (
              <AbsenceRow label={t('resume.points')}>
                {points.before}
                <GameIcon concept="ui.next" size={ARROW_SIZE} className="text-ink-soft" />
                {points.after}
              </AbsenceRow>
            )}
          </ul>
          <div className="flex flex-col gap-2">
            {hasResumeFailed ? (
              <p role="alert" className="text-no text-center text-sm">
                {translateLobby('failed')}
              </p>
            ) : null}
            <TableButton
              tone="go"
              size="wide"
              isDisabled={resumeStatus === 'pending'}
              onPress={onResume}
            >
              {t('resume.button')}
            </TableButton>
          </div>
        </div>
      </SheetPanel>
    </div>
  );
}
