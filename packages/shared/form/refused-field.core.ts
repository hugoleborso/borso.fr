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

interface TypedField {
  readonly isConnected: boolean;
  readonly required?: boolean;
  readonly type: string;
  readonly value: string;
}

export function isLeftBlank(field: TypedField | null): boolean {
  if (field?.isConnected !== true) return false;
  const { required, type, value } = field;
  const written = type === 'password' ? value : value.trim();
  return required === true && written === '';
}

export function isWritten(value: unknown): boolean {
  return typeof value === 'string' && value.trim() !== '';
}

export function listBlankNames(
  controls: ReadonlyMap<string, TypedField | null>,
): readonly string[] {
  return [...controls].flatMap(([fieldName, control]) => (isLeftBlank(control) ? [fieldName] : []));
}
