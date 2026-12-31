import type { FieldRefusal } from './refusal-text.core';
import {
  buildFieldMarker,
  composeRefusalLine,
  listBlankNames,
  selectShownRefusal,
} from './refused-field.core';

const CONTROL = ':is(input:not([type="hidden"]), select, textarea)';
const FRAMES_TO_LEAVE_THE_SENDING = 10;
const ACTS_AFTER_A_REFUSAL = ['input', 'change', 'click'] as const;

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

export interface FormOnScreen {
  readonly formId: string;
  readonly editedControls: ReadonlyMap<string, Control>;
  readonly pressed: HTMLButtonElement | null;
}

function readEventTarget(): EventTarget | null {
  // eslint-disable-next-line typescript/no-deprecated -- the one way to know what was pressed when the form is only told to submit
  const { event } = window;
  return event instanceof SubmitEvent ? event.submitter : (event?.target ?? null);
}

export function readPressedButton(): HTMLButtonElement | null {
  const target = readEventTarget();
  return target instanceof Element ? target.closest('button') : null;
}

function isControl(target: EventTarget | null): target is Control {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLSelectElement ||
    target instanceof HTMLTextAreaElement
  );
}

export function readEditedControl(): Control | null {
  const target = readEventTarget();
  return isControl(target) ? target : null;
}

function listMarkers(formId: string): readonly HTMLElement[] {
  const start = buildFieldMarker(formId, '');
  return [...document.querySelectorAll<HTMLElement>(`[data-form-field^="${start}"]`)];
}

function findDrawnControl(formId: string, fieldName: string): Control | null {
  const marker = `[data-form-field="${buildFieldMarker(formId, fieldName)}"]`;
  return document.querySelector<Control>(`${marker} + ${CONTROL}, ${marker} + * ${CONTROL}`);
}

function findSubmitButton(form: HTMLFormElement | null | undefined): HTMLButtonElement | null {
  const buttons = document.querySelectorAll<HTMLButtonElement>('button[type="submit"]');
  return [...buttons].find((button) => button.form === form) ?? null;
}

function sayRefusal(speaker: Control | HTMLButtonElement, text: string): void {
  const typeOutsideARefusal = speaker.getAttribute('type');
  const release = () => {
    speaker.setCustomValidity('');
    if (speaker instanceof HTMLButtonElement && typeOutsideARefusal !== null)
      speaker.setAttribute('type', typeOutsideARefusal);
    for (const act of ACTS_AFTER_A_REFUSAL) document.removeEventListener(act, release, true);
  };
  if (speaker instanceof HTMLButtonElement) speaker.setAttribute('type', 'submit');
  speaker.setCustomValidity(text);
  for (const act of ACTS_AFTER_A_REFUSAL) document.addEventListener(act, release, true);
  speaker.reportValidity();
}

async function waitForNextFrame(): Promise<void> {
  await new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });
}

async function waitUntilPressable(button: HTMLButtonElement): Promise<void> {
  for (let frame = 0; frame < FRAMES_TO_LEAVE_THE_SENDING && button.disabled; frame += 1)
    await waitForNextFrame();
}

async function isBroughtToFocus(control: Control): Promise<boolean> {
  control.dispatchEvent(new Event('invalid', { cancelable: true }));
  await waitForNextFrame();
  control.focus();
  return document.activeElement === control;
}

export function listBlankFields({ formId, editedControls }: FormOnScreen): readonly string[] {
  const start = buildFieldMarker(formId, '');
  const drawn = listMarkers(formId).map((marker) => {
    const fieldName = String(marker.dataset.formField).slice(start.length);
    return [fieldName, findDrawnControl(formId, fieldName)] as const;
  });
  return listBlankNames(new Map([...editedControls, ...drawn]));
}

// @FollowsBlueprint browser-edge-module
export async function nameRefusedField(
  { formId, editedControls, pressed }: FormOnScreen,
  refusals: readonly [FieldRefusal, ...FieldRefusal[]],
): Promise<void> {
  const markers = listMarkers(formId);
  const { fieldName, text } = selectShownRefusal(
    formId,
    markers.map((marker) => String(marker.dataset.formField)),
    refusals,
  );
  const control = findDrawnControl(formId, fieldName) ?? editedControls.get(fieldName) ?? null;
  if (control !== null) {
    const isFocused = await isBroughtToFocus(control);
    if (isFocused) {
      sayRefusal(control, text);
      return;
    }
  }
  const button = pressed ?? findSubmitButton(markers[0]?.closest('form'));
  if (button === null) throw new Error(`Nothing on the screen can say why ${fieldName} is refused`);
  const label = control?.labels?.[0]?.textContent ?? control?.getAttribute('aria-label');
  await waitUntilPressable(button);
  sayRefusal(button, composeRefusalLine(label, text));
}
