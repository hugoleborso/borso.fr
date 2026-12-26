import { useTranslation } from 'react-i18next';
import type { ProgressReading } from '@/ratings/progress-wording.core';

interface ProgressFigureProps {
  label: string;
  reading: ProgressReading;
}

// @FollowsBlueprint atom-plain
export function ProgressFigure({ label, reading }: ProgressFigureProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col min-w-0">
      <span className="text-sm font-bold leading-tight">{label}</span>
      <span className="text-2xl font-heading font-heavy tabular-nums">
        {reading.value ?? t('progress.unknown')}
      </span>
      {reading.notes.map((note) => (
        <span key={note.key} className="text-sm leading-tight tabular-nums">
          {t(note.key, note.values)}
        </span>
      ))}
    </div>
  );
}
