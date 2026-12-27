export type LatestTextSaveStatus = 'saved' | 'unsaved' | 'saving' | 'kept' | 'failed';

export interface LatestTextSaveState {
  readonly latestText: string;
  readonly savedText: string;
  readonly inFlightTexts: readonly string[];
  readonly keptTexts: readonly string[];
  readonly refusedText: string | null;
}

export type LatestTextSaveEvent =
  | { readonly kind: 'typed'; readonly text: string }
  | { readonly kind: 'saveStarted'; readonly text: string }
  | { readonly kind: 'saveKept'; readonly text: string }
  | { readonly kind: 'saveSucceeded'; readonly text: string }
  | { readonly kind: 'saveFailed'; readonly text: string };

// @FollowsBlueprint utils-pure-module
export function buildLatestTextSaveState(savedText: string): LatestTextSaveState {
  return { latestText: savedText, savedText, inFlightTexts: [], keptTexts: [], refusedText: null };
}

function withoutAnswered(texts: readonly string[], answered: string): readonly string[] {
  const index = texts.indexOf(answered);
  return texts.filter((_, current) => current !== index);
}

export function reduceLatestTextSave(
  state: LatestTextSaveState,
  event: LatestTextSaveEvent,
): LatestTextSaveState {
  switch (event.kind) {
    case 'typed':
      return { ...state, latestText: event.text };
    case 'saveStarted':
      return {
        ...state,
        inFlightTexts: [...state.inFlightTexts, event.text],
        refusedText: null,
      };
    case 'saveKept':
      return {
        ...state,
        inFlightTexts: withoutAnswered(state.inFlightTexts, event.text),
        keptTexts: [...state.keptTexts, event.text],
      };
    case 'saveSucceeded':
      return {
        ...state,
        savedText: event.text,
        inFlightTexts: withoutAnswered(state.inFlightTexts, event.text),
        keptTexts: withoutAnswered(state.keptTexts, event.text),
        refusedText: null,
      };
    case 'saveFailed':
      return {
        ...state,
        inFlightTexts: withoutAnswered(state.inFlightTexts, event.text),
        keptTexts: withoutAnswered(state.keptTexts, event.text),
        refusedText: event.text,
      };
  }
}

export function planNextSave(state: LatestTextSaveState): string | null {
  return state.inFlightTexts.length > 0 ? null : selectUnsentText(state);
}

export function selectLastSentText(state: LatestTextSaveState): string {
  return state.inFlightTexts.at(-1) ?? state.keptTexts.at(-1) ?? state.savedText;
}

export function selectUnsentText(state: LatestTextSaveState): string | null {
  return state.latestText === selectLastSentText(state) ? null : state.latestText;
}

export function selectUntriedText(state: LatestTextSaveState): string | null {
  return state.latestText === state.refusedText ? null : selectUnsentText(state);
}

export function selectLatestTextSaveStatus(state: LatestTextSaveState): LatestTextSaveStatus {
  if (state.inFlightTexts.length > 0) return 'saving';
  if (state.keptTexts.length > 0) return 'kept';
  if (state.refusedText !== null) return 'failed';
  return state.latestText === state.savedText ? 'saved' : 'unsaved';
}

export type TextSaveDisplay = 'none' | 'saving' | 'kept' | 'saved' | 'failed';

export function selectTextSaveDisplay(
  status: LatestTextSaveStatus,
  hasTyped: boolean,
): TextSaveDisplay {
  if (status === 'unsaved') return 'none';
  return status === 'saved' && !hasTyped ? 'none' : status;
}
