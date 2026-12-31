import type { FieldRefusal } from './refusal-text.core';

export function buildFieldMarker(formId: string, fieldName: string): string {
  return `${formId} ${fieldName}`;
}

// @FollowsBlueprint core-decision
export function selectShownRefusal(
  formId: string,
  shownMarkers: readonly string[],
  refusals: readonly [FieldRefusal, ...FieldRefusal[]],
): FieldRefusal {
  const markerOf = ({ fieldName }: FieldRefusal) => buildFieldMarker(formId, fieldName);
  const [highest] = shownMarkers.flatMap((marker) =>
    refusals.filter((refusal) => markerOf(refusal) === marker),
  );
  return highest ?? refusals[0];
}

export function composeRefusalLine(label: string | null | undefined, text: string): string {
  return [label?.trim() ?? '', text].filter((part) => part !== '').join(' · ');
}
