import { onServerAnswer } from './api.client';
import { createListeners } from './listeners.utils';

const changes = createListeners<boolean>();
let isSilent = false;

export const onServerSilenceChange = changes.add;

export function isServerSilent(): boolean {
  return isSilent;
}

function tell(isSilentNow: boolean): void {
  isSilent = isSilentNow;
  changes.emit(isSilentNow);
}

// @FollowsBlueprint external-store-module
export function noteServerSilent(): void {
  if (isSilent) return;
  const stopListening = onServerAnswer(() => {
    stopListening();
    tell(false);
  });
  tell(true);
}
