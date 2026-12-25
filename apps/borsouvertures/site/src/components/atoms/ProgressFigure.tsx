import { useTranslation } from 'react-i18next';
import type { ProgressReading } from '@/ratings/progress-wording.core';

export type FigureNotesPlace = 'under' | 'beside';

interface ProgressFigureProps {
  label: string;
  reading: ProgressReading;
  notesPlaceWhenShorter: FigureNotesPlace;
}

interface FigureLook {
  figure: string;
  label: string;
  value: string;
  note: string;
}

const FIGURE_CLASS = 'flex flex-col min-w-0';
const LABEL_CLASS = 'text-sm font-bold leading-tight shorter:leading-none';
const VALUE_CLASS = 'text-2xl font-heading font-heavy tabular-nums';
const NOTE_CLASS = 'text-sm leading-tight tabular-nums shorter:text-xs shorter:leading-tight';

const LOOK_BY_NOTES_PLACE: Record<FigureNotesPlace, FigureLook> = {
  under: {
    figure: FIGURE_CLASS,
    label: LABEL_CLASS + ' shorter:text-xs shorter:leading-tight',
    value: VALUE_CLASS + ' shorter:leading-tight',
    note: NOTE_CLASS,
  },
  beside: {
    figure:
      FIGURE_CLASS +
      ' shorter:grid shorter:grid-cols-[auto_1fr] shorter:gap-x-2 shorter:content-start',
    label: LABEL_CLASS + ' shorter:col-span-2',
    value: VALUE_CLASS + ' shorter:row-span-3 shorter:self-center',
    note: NOTE_CLASS + ' shorter:col-start-2',
  },
};

// @FollowsBlueprint atom-lookup-variants
export function ProgressFigure({ label, reading, notesPlaceWhenShorter }: ProgressFigureProps) {
  const { t } = useTranslation();
  const look = LOOK_BY_NOTES_PLACE[notesPlaceWhenShorter];
  return (
    <div className={look.figure}>
      <span className={look.label}>{label}</span>
      <span className={look.value}>{reading.value ?? t('progress.unknown')}</span>
      {reading.notes.map((note) => (
        <span key={note.key} className={look.note}>
          {t(note.key, note.values)}
        </span>
      ))}
    </div>
  );
}
