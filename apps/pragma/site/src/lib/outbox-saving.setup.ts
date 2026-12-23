import { outbox } from './api.client';
import { readSessionMember } from './session-marker.adapter';
import { type Asker, isStillShown, readShownScreen } from './shown-screen.adapter';

interface SavingFollowUp {
  readonly onSaved: () => void;
  readonly onSavedAnywhere?: () => void;
  readonly onError: (error: unknown) => void;
  readonly asker?: Asker;
}

export async function whenSaved(saving: Promise<unknown>): Promise<void> {
  const screen = readShownScreen('sheet');
  await outbox.whenAnsweredOrKept(saving);
  const hasMemberLeft = !isStillShown(screen);
  if (hasMemberLeft) await new Promise<never>(() => undefined);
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

export async function sendInOrder(sends: readonly (() => Promise<void>)[]): Promise<void> {
  const isKeptInOrder = readSessionMember() !== null;
  if (isKeptInOrder) {
    await Promise.all(sends.map((send) => send()));
    return;
  }
  for (const send of sends) await send();
}
