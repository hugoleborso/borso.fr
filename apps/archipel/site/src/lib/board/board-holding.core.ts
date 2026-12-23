import { type BoardAddress, type BoardTarget, keyOfAddress } from './board-targets.core';

export interface HeldMove {
  readonly moment: string;
  readonly from: BoardAddress;
}

export interface HeldChoice {
  readonly moment: string;
  readonly target: BoardTarget;
}

function isMoveSource(target: BoardTarget): boolean {
  return target.role === 'move-source' || target.canStartMove;
}

// @FollowsBlueprint core-client-state-machine
export function readHeldMove(
  held: HeldMove | null,
  moment: string,
  targets: readonly BoardTarget[],
): BoardAddress | null {
  if (held?.moment !== moment) return null;
  const key = keyOfAddress(held.from);
  const isOffered = targets.some(
    (target) => keyOfAddress(target.address) === key && isMoveSource(target),
  );
  return isOffered ? held.from : null;
}

export function readHeldChoice(
  choice: HeldChoice | null,
  moment: string,
  targets: readonly BoardTarget[],
): BoardTarget | null {
  if (choice?.moment !== moment) return null;
  const { address, role } = choice.target;
  const key = keyOfAddress(address);
  return (
    targets.find((target) => target.role === role && keyOfAddress(target.address) === key) ?? null
  );
}
