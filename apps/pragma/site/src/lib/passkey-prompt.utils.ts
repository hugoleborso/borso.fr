const CLOSED_PROMPT_ERROR_NAMES: ReadonlySet<string> = new Set(['NotAllowedError', 'AbortError']);

// @FollowsBlueprint utils-pure-module
export function isPasskeyPromptClosed(error: unknown): boolean {
  return error instanceof Error && CLOSED_PROMPT_ERROR_NAMES.has(error.name);
}

export const QUIET_WHEN_PROMPT_CLOSED = { isSaidByScreen: isPasskeyPromptClosed } as const;
