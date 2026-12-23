const CLOSED_PROMPT_ERROR_NAMES: ReadonlySet<string> = new Set(['NotAllowedError', 'AbortError']);

export class PasskeyPromptClosedError extends Error {
  override readonly name = 'PasskeyPromptClosedError';
}

// @FollowsBlueprint utils-pure-module
export function nameClosedPrompt(error: unknown): unknown {
  const isClosed = error instanceof Error && CLOSED_PROMPT_ERROR_NAMES.has(error.name);
  return isClosed ? new PasskeyPromptClosedError(error.name, { cause: error }) : error;
}
