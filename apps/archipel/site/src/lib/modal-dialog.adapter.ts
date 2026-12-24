// @FollowsBlueprint ref-callback-browser-api
export function openAsModalDialog(dialog: HTMLDialogElement): () => void {
  dialog.showModal();
  return () => {
    dialog.close();
  };
}
