export interface ElementSize {
  readonly width: number;
  readonly height: number;
}

// @FollowsBlueprint core-decision
export function keepKnownSize(known: ElementSize | null, measured: ElementSize): ElementSize {
  const isUnchanged = known?.width === measured.width && known.height === measured.height;
  return isUnchanged ? known : measured;
}

export function hasRoomToDraw(size: ElementSize | null): size is ElementSize {
  return size !== null && size.width > 0 && size.height > 0;
}
