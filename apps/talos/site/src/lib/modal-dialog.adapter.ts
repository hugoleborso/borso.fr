// @FollowsBlueprint ref-callback-browser-api
export function openAsModalDialog(dialog: HTMLDialogElement | null): () => void {
  dialog?.showModal();
  return () => dialog?.close();
}

// @FollowsBlueprint ref-callback-browser-api
export function markAsDialogInitialFocus(element: HTMLElement | null): void {
  element?.setAttribute('autofocus', '');
}
