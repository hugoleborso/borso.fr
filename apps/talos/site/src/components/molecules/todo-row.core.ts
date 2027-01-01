const WRAPPED_TEXT_LENGTH = 110;

export interface TodoRowTextView {
  readonly isTextCut: boolean;
  readonly readerLines: readonly string[] | null;
}

function isWrapped(text: string): boolean {
  return text.length > WRAPPED_TEXT_LENGTH;
}

// @FollowsBlueprint core-view-projection
export function describeTodoRowText(
  text: string,
  notes: readonly { readonly text: string }[],
): TodoRowTextView {
  const noteTexts = notes.map((note) => note.text);
  return {
    isTextCut: isWrapped(text),
    readerLines: noteTexts.some(isWrapped) ? [text, ...noteTexts] : null,
  };
}
