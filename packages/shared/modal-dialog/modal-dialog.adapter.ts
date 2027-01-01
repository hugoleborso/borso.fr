// @FollowsBlueprint ref-callback-browser-api
export function openAsModalDialog(dialog: HTMLDialogElement | null): () => void {
  dialog?.showModal();
  return () => dialog?.close();
}
