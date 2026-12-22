import type { ReviewOutcome } from '@domain/review-event.core';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/atoms/Button';
import { ExternalLink } from '@/components/atoms/ExternalLink';
import { Icon, type IconName } from '@/components/atoms/Icon';

interface TrainingVerdictProps {
  outcome: ReviewOutcome;
  gainedPoints: number;
  answer: string;
  texts: readonly string[];
  sourceUrl: string | null;
  onNext: () => void;
}

interface VerdictLook {
  titleClass: string;
  icon: IconName;
  titleKey: 'training.verdict.recalled' | 'training.verdict.missed';
  answerClass: string;
}

const PANEL_CLASS =
  'fixed inset-x-0 bottom-0 z-30 roomy:static rounded-t-card roomy:rounded-card ' +
  'border-t-(length:--border-verdict) border-verdict-panel-edge bg-verdict-panel text-on-verdict-panel shadow-verdict animate-verdict-in';

const TITLE_CLASS = 'flex items-center gap-2 text-2xl font-heading font-heavy leading-none';

const LOOK_BY_OUTCOME: Record<ReviewOutcome, VerdictLook> = {
  recalled: {
    titleClass: TITLE_CLASS + ' text-verdict-right',
    icon: 'check',
    titleKey: 'training.verdict.recalled',
    answerClass: 'sr-only',
  },
  missed: {
    titleClass: TITLE_CLASS + ' text-verdict-wrong',
    icon: 'close',
    titleKey: 'training.verdict.missed',
    answerClass: 'text-base font-bold leading-snug',
  },
};

// @FollowsBlueprint molecule-presentational
export function TrainingVerdict({
  outcome,
  gainedPoints,
  answer,
  texts,
  sourceUrl,
  onNext,
}: TrainingVerdictProps) {
  const { t } = useTranslation();
  const isPlain = gainedPoints === 0;
  const look = LOOK_BY_OUTCOME[outcome];
  return (
    <section role="status" className={PANEL_CLASS}>
      <div className="flex flex-col gap-3 w-full max-w-xl mx-auto px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
        <div className={look.titleClass}>
          <span className="inline-flex animate-combo-pop">
            <Icon name={look.icon} />
          </span>
          <h3 className="flex-1">{t(look.titleKey)}</h3>
          {isPlain ? null : (
            <span className="px-3 py-1.5 rounded-control bg-points text-on-points shadow-bead tabular-nums animate-combo-pop">
              {t('training.gain', { points: gainedPoints })}
            </span>
          )}
        </div>
        <div className="flex flex-col gap-1.5 max-h-[30svh] overflow-y-auto overscroll-contain roomy:max-h-none">
          <p className={look.answerClass}>{t('training.verdict.answer', { answer })}</p>
          {texts.map((text) => (
            <p key={text} className="text-base leading-snug">
              {text}
            </p>
          ))}
          {sourceUrl === null ? null : (
            <ExternalLink href={sourceUrl} label={t('training.source')} tone="inherited" />
          )}
        </div>
        <div className="grid">
          <Button label={t('training.next')} variant="primary" onActivate={onNext} />
        </div>
      </div>
    </section>
  );
}
