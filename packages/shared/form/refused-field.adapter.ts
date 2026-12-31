import type { FieldRefusal } from './refusal-text.core';
import { buildFieldMarker, composeRefusalLine, selectShownRefusal } from './refused-field.core';

const CONTROL = ':is(input:not([type="hidden"]), select, textarea)';
const ACTS_AFTER_A_REFUSAL = ['input', 'change', 'click'] as const;

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function listMarkers(formId: string): readonly HTMLElement[] {
  const start = buildFieldMarker(formId, '');
  return [...document.querySelectorAll<HTMLElement>(`[data-form-field^="${start}"]`)];
}

function findControl(formId: string, fieldName: string): Control | null {
  const marker = `[data-form-field="${buildFieldMarker(formId, fieldName)}"]`;
  return document.querySelector<Control>(`${marker} + ${CONTROL}, ${marker} + * ${CONTROL}`);
}

function findSubmitButton(form: HTMLFormElement | null | undefined): HTMLButtonElement | null {
  const buttons = document.querySelectorAll<HTMLButtonElement>('button[type="submit"]');
  return [...buttons].find((button) => button.form === form) ?? null;
}

function sayRefusal(speaker: Control | HTMLButtonElement, text: string): void {
  const { form } = speaker;
  const release = () => {
    speaker.setCustomValidity('');
    for (const act of ACTS_AFTER_A_REFUSAL) form?.removeEventListener(act, release, true);
  };
  speaker.setCustomValidity(text);
  for (const act of ACTS_AFTER_A_REFUSAL) form?.addEventListener(act, release, true);
  speaker.reportValidity();
}

async function waitForNextFrame(): Promise<void> {
  await new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });
}

async function isBroughtToFocus(control: Control): Promise<boolean> {
  control.dispatchEvent(new Event('invalid', { cancelable: true }));
  await waitForNextFrame();
  control.focus();
  return document.activeElement === control;
}

// @FollowsBlueprint browser-edge-module
export async function nameRefusedField(
  formId: string,
  refusals: readonly [FieldRefusal, ...FieldRefusal[]],
): Promise<void> {
  const markers = listMarkers(formId);
  const { fieldName, text } = selectShownRefusal(
    formId,
    markers.map((marker) => String(marker.dataset.formField)),
    refusals,
  );
  const control = findControl(formId, fieldName);
  if (control !== null) {
    const isFocused = await isBroughtToFocus(control);
    if (isFocused) {
      sayRefusal(control, text);
      return;
    }
  }
  const button = findSubmitButton(markers[0]?.closest('form'));
  if (button === null) throw new Error(`Nothing on the screen can say why ${fieldName} is refused`);
  const label = control?.labels?.[0]?.textContent ?? control?.getAttribute('aria-label');
  sayRefusal(button, composeRefusalLine(label, text));
}
