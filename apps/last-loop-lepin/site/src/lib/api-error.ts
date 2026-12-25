// @FollowsBlueprint named-domain-error
export class ApiError extends Error {
  override readonly name = 'ApiError';
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`API ${status}`);
  }
}

export async function readApiError(response: {
  readonly status: number;
  readonly json: () => Promise<unknown>;
}): Promise<ApiError> {
  return new ApiError(response.status, await response.json().catch(() => null));
}
