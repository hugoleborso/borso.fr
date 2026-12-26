const ISRC_PATTERN = /^[A-Za-z]{2}[A-Za-z0-9]{3}\d{7}$/;

// @FollowsBlueprint core-decision
export function asSearchableIsrc(candidate: string): string | null {
  const trimmed = candidate.trim();
  return ISRC_PATTERN.test(trimmed) ? trimmed.toUpperCase() : null;
}

export function selectResolvableIsrc(isrcs: readonly string[]): string | null {
  for (const candidate of isrcs) {
    const searchable = asSearchableIsrc(candidate);
    if (searchable !== null) return searchable;
  }
  return null;
}
