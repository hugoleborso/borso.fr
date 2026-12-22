import type { ReviewOutcome } from '@domain/review-event.core';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/atoms/Button';
import { DISPLAY_CLASS, SHEET_SCOPE_CLASS } from '@/components/atoms/display-styles';
import { ExternalLink } from '@/components/atoms/ExternalLink';
import type { ValueByFlag } from '@/lib/componentTable.types';

interface TrainingVerdictProps {
  coach: ReactNode;
  outcome: ReviewOutcome;
  gainedPoints: number;
  answer: string;
  texts: readonly string[];
  sourceUrl: string | null;
  isBesideBoardOnly: boolean;
  onNext: () => void;
}

interface VerdictLook {
  titleClass: string;
  titleKey: 'training.verdict.recalled' | 'training.verdict.missed';
}

const PANEL_CLASS =
  SHEET_SCOPE_CLASS +
  ' fixed inset-x-0 bottom-0 z-30 flex flex-col rounded-t-ground shadow-verdict animate-verdict-in ' +
  'after:absolute after:inset-x-0 after:top-full after:h-16 after:bg-sheet roomy:after:hidden ' +
  'roomy:static roomy:rounded-card roomy:shadow-none ';

const PANEL_CLASS_BY_BESIDE_BOARD_ONLY: ValueByFlag<string> = {
  true:
    PANEL_CLASS +
    'min-h-[calc(100svh-100vw-3.875rem-env(safe-area-inset-top))] rounded-none roomy:min-h-0',
  false: PANEL_CLASS,
};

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
  'flex items-center gap-2.5 py-(--pad-verdict-row) pr-(--pad-verdict-end) -rotate-(--tilt-verdict) rounded-card ' +
  'border-(length:--border-card) border-outline bg-verdict-row shadow-verdict-row animate-verdict-row';

const POINTS_CLASS =
  DISPLAY_CLASS +
  ' inline-flex items-center justify-center shrink-0 min-w-13 min-h-(--points-height) px-2 rounded-points text-2xl leading-none tabular-nums ' +
  'rotate-(--tilt-badge) border-(length:--border-card) border-outline bg-points text-on-points shadow-points animate-points-in';

// @FollowsBlueprint molecule-presentational
export function TrainingVerdict({
  coach,
  outcome,
  gainedPoints,
  answer,
  texts,
  sourceUrl,
  isBesideBoardOnly,
  onNext,
}: TrainingVerdictProps) {
  const { t } = useTranslation();
  const isPlain = gainedPoints === 0;
  const look = LOOK_BY_OUTCOME[outcome];
  return (
    <section role="status" className={PANEL_CLASS_BY_BESIDE_BOARD_ONLY[`${isBesideBoardOnly}`]}>
      <div className="flex flex-1 flex-col gap-3 w-full max-w-xl mx-auto px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+0.875rem)]">
        <div className={ROW_CLASS}>
          <div className="w-18 shrink-0 origin-bottom animate-verdict-coach">{coach}</div>
          <div className="flex flex-col flex-1 min-w-0 gap-1">
            <h3 className={look.titleClass}>{t(look.titleKey)}</h3>
            <p className="text-sm font-bold leading-snug line-clamp-2 text-on-verdict-row-muted">
              <span className="sr-only">{t('training.verdict.answer', { answer: '' })}</span>
              {answer}
            </p>
          </div>
          {isPlain ? null : (
            <span className={POINTS_CLASS}>{t('training.gain', { points: gainedPoints })}</span>
          )}
        </div>
        <div className="flex flex-col flex-1 gap-1.5 max-h-[34svh] overflow-y-auto overscroll-contain animate-verdict-text roomy:max-h-none">
          {texts.map((text) => (
            <p key={text} className="text-body">
              {text}
            </p>
          ))}
          {sourceUrl === null ? null : (
            <ExternalLink href={sourceUrl} label={t('training.source')} tone="inherited" />
          )}
        </div>
        <div className="grid pt-1.5">
          <Button label={t('training.next')} variant="primary" size="large" onActivate={onNext} />
        </div>
      </div>
    </section>
  );
}
