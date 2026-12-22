import { useTranslation } from 'react-i18next';
import { Card } from '@/components/atoms/Card';
import { DisplayTitle } from '@/components/atoms/DisplayTitle';
import { Icon } from '@/components/atoms/Icon';
import { selectSkillFace } from '@/components/molecules/training-skill-face.core';
import { readStanding } from '@/ratings/progress-wording.core';
import { useSkillRatings } from '@/ratings/skill-ratings.hook';

// @FollowsBlueprint organism-presentational
export function ProgressSkills() {
  const { t } = useTranslation();
  const ratings = useSkillRatings();
  return (
    <section className="flex flex-col gap-3">
      <DisplayTitle text={t('progress.skills.title')} size="section" />
      <Card>
        <ul className="flex flex-col">
          {[...ratings].map(([skill, standing]) => {
            const face = selectSkillFace(skill);
            const reading = readStanding(standing);
            return (
              <li
                key={skill}
                className="flex items-center gap-3 min-h-14 py-2 border-b border-rule last:border-b-0"
              >
                <span className="overflow-hidden rounded-medal outline-2 outline-ink/20">
                  <span className={face.fieldClass}>
                    <span className="flex items-center justify-center size-10">
                      <Icon name={face.icon} />
                    </span>
                  </span>
                </span>
                <span className="flex flex-col flex-1 min-w-0">
                  <span className="font-bold leading-tight">{t(face.nameKey)}</span>
                  <span className="text-sm leading-tight tabular-nums">
                    {reading.notes.map((note) => t(note.key, note.values)).join(', ')}
                  </span>
                </span>
                <span className="text-2xl font-heading font-heavy tabular-nums">
                  {reading.value ?? t('progress.unknown')}
                </span>
              </li>
            );
          })}
        </ul>
      </Card>
      <p className="text-sm text-ink-muted">{t('progress.skills.caption')}</p>
    </section>
  );
}
