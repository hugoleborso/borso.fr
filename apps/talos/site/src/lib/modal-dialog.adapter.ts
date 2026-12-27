const openDialogs = new Set<HTMLDialogElement>();
const dialogListeners = new Set<() => void>();

function publishOpenDialogs(): void {
  for (const listener of dialogListeners) listener();
}

export function subscribeToModalDialogs(onStoreChange: () => void): () => void {
  dialogListeners.add(onStoreChange);
  return () => {
    dialogListeners.delete(onStoreChange);
  };
}

export function readTopModalDialog(): HTMLDialogElement | null {
  return [...openDialogs].at(-1) ?? null;
}

// @FollowsBlueprint ref-callback-browser-api
export function openAsModalDialog(dialog: HTMLDialogElement | null): () => void {
  if (dialog === null) return () => undefined;
  dialog.showModal();
  openDialogs.add(dialog);
  publishOpenDialogs();
  return () => {
    dialog.close();
    openDialogs.delete(dialog);
    publishOpenDialogs();
  };
}

// @FollowsBlueprint ref-callback-browser-api
export function markAsDialogInitialFocus(element: HTMLElement | null): void {
  element?.setAttribute('autofocus', '');
}
