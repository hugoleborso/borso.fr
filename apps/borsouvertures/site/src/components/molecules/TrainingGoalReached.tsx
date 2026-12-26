import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/atoms/Button';
import { DISPLAY_CLASS } from '@/components/atoms/display-styles';
import { FlameArt } from '@/components/atoms/FlameArt';
import { GoalDecor } from '@/components/atoms/GoalDecor';
import { listTitleWords } from '@/lib/title-letters.core';
import type { DailyGoal } from '@/training/training-machine.types';

interface TrainingGoalReachedProps {
  coach: ReactNode;
  dailyGoal: DailyGoal;
  streakDays: number;
  onContinue: () => void;
}

const COACH_ROOM_CLASS =
  'flex flex-col items-center justify-end w-full min-h-0 basis-84 [container-type:size] ' +
  'sideways:self-stretch sideways:shrink-0 sideways:basis-54';

const NUMBER_CLASS =
  DISPLAY_CLASS +
  ' relative z-1 -mt-3 text-giant tabular-nums text-on-goal-number animate-goal-number';

const TITLE_CLASS =
  DISPLAY_CLASS + ' relative z-1 mt-5 py-1.5 text-4xl leading-[1.1] text-on-goal-title';

const FLAME_CLASS =
  'relative z-1 flex items-center gap-2 mt-5 py-1.5 pl-3 pr-4.5 rounded-full ' +
  'bg-goal-flame text-on-goal-flame text-lg font-bold animate-goal-flame';

// @FollowsBlueprint molecule-presentational
export function TrainingGoalReached({
  coach,
  dailyGoal,
  streakDays,
  onContinue,
}: TrainingGoalReachedProps) {
  const { t } = useTranslation();
  const title = t('training.goal.title');
  return (
    <section
      role="status"
      className="absolute inset-0 z-40 flex flex-col overflow-hidden bg-goal animate-goal-screen"
    >
      <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
        <GoalDecor />
      </div>
      <div className="relative flex flex-1 flex-col items-center justify-center min-h-0 px-4 pb-5 pt-[env(safe-area-inset-top)] sideways:flex-row sideways:gap-8 text-center">
        <div className={COACH_ROOM_CLASS}>
          <div className="w-[min(13.5rem,64cqh)] origin-bottom animate-goal-coach">
            <div className="origin-bottom animate-goal-coach-idle">{coach}</div>
          </div>
        </div>
        <div className="flex flex-col items-center">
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
