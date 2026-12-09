import { z } from 'zod';

const FIRST_ENTRY_INDEX = 0;
const routerHistoryStateSchema = z.object({ idx: z.number().int() });

export type BackStep =
  | { readonly kind: 'go-back' }
  | { readonly kind: 'replace'; readonly href: string };

export interface BackStepVisitor {
  readonly goBack: () => void;
  readonly replace: (href: string) => void;
}

// @FollowsBlueprint core-view-intent
export function selectBackStep(historyState: unknown, fallbackHref: string): BackStep {
  const routerState = routerHistoryStateSchema.safeParse(historyState);
  const entryIndex = routerState.success ? routerState.data.idx : FIRST_ENTRY_INDEX;
  if (entryIndex > FIRST_ENTRY_INDEX) return { kind: 'go-back' };
  return { kind: 'replace', href: fallbackHref };
}

export function applyBackStep(step: BackStep, visitor: BackStepVisitor): void {
  if (step.kind === 'go-back') {
    visitor.goBack();
    return;
  }
  visitor.replace(step.href);
}
