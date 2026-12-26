import type { ReviewOutcome } from '@domain/review-event.core';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/atoms/Button';
import { DISPLAY_CLASS, SHEET_SCOPE_CLASS } from '@/components/atoms/display-styles';
import { ExternalLink } from '@/components/atoms/ExternalLink';
import { Modal } from '@/components/atoms/Modal';
import { useIsTextClipped } from '@/lib/clipped-text.hook';
import type { ValueByFlag } from '@/lib/componentTable.types';

interface TrainingVerdictProps {
  coach: ReactNode;
  outcome: ReviewOutcome;
  gainedPoints: number;
  answer: string;
  hiddenMoves: string | null;
  texts: readonly string[];
  sourceUrl: string | null;
  onAnalyse: (() => void) | null;
  onNext: () => void;
}

interface VerdictLook {
  titleClass: string;
  titleKey: 'training.verdict.recalled' | 'training.verdict.missed';
}

const PANEL_CLASS =
  SHEET_SCOPE_CLASS +
  ' absolute inset-x-0 bottom-0 top-board-frame landscape:top-0 z-10 flex flex-col gap-2 portrait:short:gap-1 px-4 pt-2 portrait:short:pt-1 landscape:pt-3 pb-3 animate-verdict-in ' +
  'after:absolute after:inset-x-0 after:top-full after:h-16 after:bg-sheet ' +
  'roomy:rounded-card roomy:after:hidden landscape:rounded-card landscape:after:hidden';

const TITLE_CLASS = DISPLAY_CLASS + ' text-2xl leading-[1.05] text-balance';

const LOOK_BY_OUTCOME: Record<ReviewOutcome, VerdictLook> = {
  recalled: {
    titleClass: TITLE_CLASS + ' text-on-verdict-row',
    titleKey: 'training.verdict.recalled',
  },
  missed: {
    titleClass: TITLE_CLASS + ' text-on-verdict-row-wrong',
    titleKey: 'training.verdict.missed',
  },
};

const ROW_CLASS =
  'flex items-center gap-2.5 shrink-0 py-(--pad-verdict-row) rounded-card ' + 'animate-verdict-row';

const ROW_CLASS_BY_EXPLAINED: ValueByFlag<string> = {
  true: ROW_CLASS,
  false: ROW_CLASS + ' my-auto',
};

const ANSWER_CLASS = 'font-bold leading-snug text-on-verdict-row-muted';

const ANSWER_CLASS_BY_EXPLAINED: ValueByFlag<string> = {
  true: ANSWER_CLASS + ' text-sm',
  false: ANSWER_CLASS + ' text-lg',
};

const POINTS_CLASS =
  DISPLAY_CLASS +
  ' inline-flex items-center justify-center shrink-0 min-w-13 min-h-(--points-height) px-2 rounded-points text-2xl leading-none tabular-nums ' +
  'bg-points text-on-points shadow-points animate-points-in';

const ACTIONS_CLASS =
  'flex items-center gap-3 @max-[18.5rem]:-ml-1 @max-[18.5rem]:gap-1 @max-[18.5rem]:[&>button]:px-1 @max-[18.5rem]:[&>div_span]:px-2';

// @FollowsBlueprint molecule-local-state
export function TrainingVerdict({
  coach,
  outcome,
  gainedPoints,
  answer,
  hiddenMoves,
  texts,
  sourceUrl,
  onAnalyse,
  onNext,
}: TrainingVerdictProps) {
  const { t } = useTranslation();
  const [shownText, setShownText] = useState<HTMLElement | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const isClipped = useIsTextClipped(shownText);
  const hasMoreToRead = isClipped || sourceUrl !== null;
  const isPlain = gainedPoints === 0;
  const isExplained = texts.length > 0;
  const look = LOOK_BY_OUTCOME[outcome];
  return (
    <section role="status" data-verdict className={PANEL_CLASS}>
      <div className={ROW_CLASS_BY_EXPLAINED[`${isExplained}`]}>
        <div className="w-15 shrink-0 origin-bottom animate-verdict-coach">{coach}</div>
        <div className="flex flex-col flex-1 min-w-0 gap-1">
          <h3 className={look.titleClass}>{t(look.titleKey)}</h3>
          <p className={ANSWER_CLASS_BY_EXPLAINED[`${isExplained}`]}>
            <span className="sr-only">{t('training.verdict.answer', { answer: '' })}</span>
            {answer}
          </p>
        </div>
        {isPlain ? null : (
          <span className={POINTS_CLASS}>{t('training.gain', { points: gainedPoints })}</span>
        )}
      </div>
      {isExplained ? (
        <div className="min-h-0 animate-verdict-text">
          {hiddenMoves === null ? null : (
            <p className="font-mono text-base leading-6 font-bold">{hiddenMoves}</p>
          )}
          <p ref={setShownText} className="text-base leading-snug line-clamp-3">
            {texts.join(' ')}
          </p>
        </div>
      ) : null}
      <div className="shrink-0 mt-auto @container">
        <div className={ACTIONS_CLASS}>
          {hasMoreToRead ? (
            <Button
              label={t('training.read-all')}
              variant="quiet"
              onActivate={() => setIsSheetOpen(true)}
            />
          ) : null}
          {onAnalyse === null ? null : (
            <Button label={t('training.analysis.open')} variant="quiet" onActivate={onAnalyse} />
          )}
          <div className="grid flex-1">
            <Button label={t('training.next')} variant="primary" size="large" onActivate={onNext} />
          </div>
        </div>
      </div>
      {isSheetOpen ? (
        <Modal
          title={answer}
          closeLabel={t('training.close-explanation')}
          onClose={() => setIsSheetOpen(false)}
        >
          {texts.map((text) => (
            <p key={text} className="max-w-[65ch] text-body">
              {text}
            </p>
          ))}
          {sourceUrl === null ? null : (
            <ExternalLink href={sourceUrl} label={t('training.source')} tone="inherited" />
          )}
        </Modal>
      ) : null}
    </section>
  );
}
