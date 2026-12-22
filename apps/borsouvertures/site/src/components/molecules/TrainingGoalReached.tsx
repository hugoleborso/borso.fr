import type { ComponentType, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/atoms/Button';
import { DISPLAY_CLASS } from '@/components/atoms/display-styles';
import { FlameArt } from '@/components/atoms/FlameArt';
import { GoalDecorArcade } from '@/components/atoms/GoalDecorArcade';
import { GoalDecorGrenadine } from '@/components/atoms/GoalDecorGrenadine';
import { GoalDecorStickers } from '@/components/atoms/GoalDecorStickers';
import { GoalDecorVeillee } from '@/components/atoms/GoalDecorVeillee';
import { listTitleWords } from '@/lib/title-letters.core';
import { useLook } from '@/theme/look.hook';
import type { LookId } from '@/theme/looks.utils';
import type { DailyGoal } from '@/training/training-machine.types';

interface TrainingGoalReachedProps {
  coach: ReactNode;
  dailyGoal: DailyGoal;
  streakDays: number;
  onContinue: () => void;
}

const DECOR_BY_LOOK: Record<LookId, ComponentType> = {
  veillee: GoalDecorVeillee,
  arcade: GoalDecorArcade,
  stickers: GoalDecorStickers,
  grenadine: GoalDecorGrenadine,
};

const NUMBER_CLASS =
  DISPLAY_CLASS +
  ' relative z-1 -mt-3 px-(--pad-goal) text-giant tabular-nums -rotate-(--tilt-goal) rounded-goal ' +
  'border-(length:--border-goal) border-outline bg-goal-number text-on-goal-number shadow-goal-badge ' +
  '[-webkit-text-stroke:var(--stroke-goal-number)_var(--color-goal-stroke)] [paint-order:stroke_fill] animate-goal-number';

const TITLE_CLASS =
  DISPLAY_CLASS +
  ' relative z-1 mt-5 px-(--pad-goal) py-1.5 text-4xl leading-[1.1] rotate-(--tilt-goal-title) rounded-choice ' +
  'border-(length:--border-card) border-outline bg-goal-title text-on-goal-title shadow-goal-badge ' +
  '[-webkit-text-stroke:var(--stroke-goal-title)_var(--color-goal-stroke)] [paint-order:stroke_fill] animate-goal-title';

const FLAME_CLASS =
  'relative z-1 flex items-center gap-2 mt-5 py-1.5 pl-3 pr-4.5 -rotate-(--tilt-first) rounded-full ' +
  'border-(length:--border-card) border-outline bg-goal-flame text-on-goal-flame shadow-goal-badge ' +
  'text-lg font-bold animate-goal-flame';

// @FollowsBlueprint molecule-presentational
export function TrainingGoalReached({
  coach,
  dailyGoal,
  streakDays,
  onContinue,
}: TrainingGoalReachedProps) {
  const { t } = useTranslation();
  const { lookId } = useLook();
  const Decor = DECOR_BY_LOOK[lookId];
  const title = t('training.goal.title');
  return (
    <section
      role="status"
      className="fixed inset-0 z-40 flex flex-col overflow-hidden bg-goal animate-goal-screen"
    >
      <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
        <Decor />
      </div>
      <div className="relative flex flex-1 flex-col items-center justify-center min-h-0 px-4 pt-[env(safe-area-inset-top)] text-center">
        <div className="w-54 origin-bottom animate-goal-coach">
          <div className="origin-bottom animate-goal-coach-idle">{coach}</div>
        </div>
        <p className={NUMBER_CLASS}>
          <span className="sr-only">
            {t('training.goal.value', { points: dailyGoal.points, goal: dailyGoal.goal })}
          </span>
          <span aria-hidden="true">{dailyGoal.points}</span>
        </p>
        <h2 className={TITLE_CLASS}>
          <span className="sr-only">{title}</span>
          <span aria-hidden="true">
            {listTitleWords(title).map((word) => (
              <span key={word.id} className="inline-block whitespace-nowrap mx-[0.12em]">
                {word.letters.map((letter) => (
                  <span
                    key={letter.id}
                    className="inline-block animate-goal-letter"
                    style={{
                      animationDelay: `calc(var(--motion-letter-start) + var(--motion-letter) * ${String(letter.order)})`,
                    }}
                  >
                    {letter.letter}
                  </span>
                ))}
              </span>
            ))}
          </span>
        </h2>
        <p className={FLAME_CLASS}>
          <span className="size-7">
            <FlameArt />
          </span>
          {t('looks.flame-days', { count: streakDays })}
        </p>
      </div>
      <div className="relative grid w-full max-w-xl mx-auto px-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] animate-goal-button">
        <Button
          label={t('training.goal.continue')}
          variant="primary"
          size="large"
          onActivate={onContinue}
        />
      </div>
    </section>
  );
}
