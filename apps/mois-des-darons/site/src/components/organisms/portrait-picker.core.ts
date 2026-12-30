interface PortraitSend {
  readonly isPending: boolean;
  readonly error: unknown;
}

// @FollowsBlueprint core-view-projection
export function describePortraitSend(upload: PortraitSend, change: PortraitSend): PortraitSend {
  return {
    isPending: upload.isPending || change.isPending,
    error: upload.error ?? change.error,
  };
}
