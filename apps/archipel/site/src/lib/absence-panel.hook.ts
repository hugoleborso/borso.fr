import type { AbsenceSummary } from '@domain/views/live-message.types';
import { useState } from 'react';
import { answerAbsence, keepAbsence, NO_ABSENCE_KEPT } from './absence-sheet.core';

interface AbsencePanel {
  readonly isOpen: boolean;
  readonly summary: AbsenceSummary | null;
  readonly answer: () => void;
}

// @FollowsBlueprint hook-stateful-helper
export function useAbsencePanel(current: AbsenceSummary | null, isAway: boolean): AbsencePanel {
  const [held, setHeld] = useState(NO_ABSENCE_KEPT);
  const kept = keepAbsence(held, current, isAway);
  const hasMoved = kept !== held;
  if (hasMoved) setHeld(kept);
  return {
    isOpen: isAway || kept.summary !== null,
    summary: isAway ? current : kept.summary,
    answer: () => setHeld((latest) => answerAbsence(latest, isAway)),
  };
}
