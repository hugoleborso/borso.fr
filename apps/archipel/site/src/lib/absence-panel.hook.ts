import type { AbsenceSummary } from '@domain/views/live-message.types';
import { useState } from 'react';

interface AbsencePanel {
  readonly isOpen: boolean;
  readonly summary: AbsenceSummary | null;
  readonly answer: () => void;
}

// @FollowsBlueprint hook-stateful-helper
export function useAbsencePanel(current: AbsenceSummary | null, isAway: boolean): AbsencePanel {
  const [kept, setKept] = useState<AbsenceSummary | null>(null);
  // Stryker disable next-line BooleanLiteral: equivalent mutant, keeping a summary sets this to false, and with none kept the reset changes nothing.
  const [isAnswered, setIsAnswered] = useState(false);
  const isNews = isAway && current !== null && current !== kept;
  const isOver = !isAway && isAnswered;
  if (isNews) {
    setKept(current);
    setIsAnswered(false);
  }
  if (isOver) {
    setKept(null);
    setIsAnswered(false);
  }
  return {
    isOpen: isAway || kept !== null,
    summary: isAway ? current : kept,
    answer: () => (isAway ? setIsAnswered(true) : setKept(null)),
  };
}
