import { outbox } from './api.client';
import { readSessionMember } from './session-marker.adapter';
import { type Asker, isStillShown, lockForm, readShownScreen } from './shown-screen.adapter';

interface SavingFollowUp {
  readonly onSaved: () => void;
  readonly onSavedAnywhere?: () => void;
  readonly onError: (error: unknown) => void;
  readonly asker?: Asker;
}

export const whenAnsweredOrKept = outbox.whenAnsweredOrKept;

export function lockFormDuring<Row>(creating: Promise<Row>): Promise<Row> {
  const unlock = lockForm();
  void outbox.whenAnsweredOrKept(creating).then(unlock, unlock);
  return creating;
}

export async function whenSaved(saving: Promise<unknown>, moveOn: () => void): Promise<void> {
  const screen = readShownScreen('sheet');
  await outbox.whenAnsweredOrKept(saving);
  const canMoveOn = isStillShown(screen);
  if (canMoveOn) moveOn();
}

// @FollowsBlueprint machine-singleton
export function followSaving(
  saving: Promise<unknown>,
  { onSaved, onSavedAnywhere, onError, asker = 'sheet' }: SavingFollowUp,
): void {
  const screen = readShownScreen(asker);
  const moveOn = (): void => {
    onSavedAnywhere?.();
    const canMoveOn = isStillShown(screen);
    if (canMoveOn) onSaved();
  };
  void outbox.whenAnsweredOrKept(saving).then(moveOn, onError);
}

export interface AnswerSteps {
  readonly onKept: () => void;
  readonly onAnswered: () => void;
  readonly onRefused: () => void;
}

export function followAnswer(saving: Promise<unknown>, steps: AnswerSteps): void {
  let isWaiting = true;
  const once = (step: () => void) => (): void => {
    isWaiting = false;
    step();
  };
  saving.then(once(steps.onAnswered), once(steps.onRefused));
  outbox.whenAnsweredOrKept(saving).then(
    () => {
      if (isWaiting) steps.onKept();
    },
    () => undefined,
  );
}

export async function sendInOrder(sends: readonly (() => Promise<void>)[]): Promise<void> {
  const isKeptInOrder = readSessionMember() !== null;
  if (isKeptInOrder) {
    await Promise.all(sends.map((send) => send()));
    return;
  }
  for (const send of sends) await send();
}
