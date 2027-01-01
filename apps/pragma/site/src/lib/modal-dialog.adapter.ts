/**
 * @Blueprint ref-callback-browser-api
 * @BlueprintName Ref Callback Driving A Browser API
 * @BlueprintUsage Use for calling an imperative DOM method when React attaches a node, in place of a mount effect.
 * @BlueprintDescription Declares the callback at module level so React sees one identity and attaches the node once, and reaches the method through optional chaining so the detach call, which passes null, is a no-op needing no branch. Its test makes that null call, or the mutation gate keeps the optional chain alive. A dialog is opened where it is rendered, with nothing watching an open prop.
 * @DependsOnExternal browser-dialog
 */

const FIRST_FIELD_SELECTOR =
  '[data-sheet-body] input:not([type=hidden]):not([type=checkbox]):not([type=radio]), [data-sheet-body] textarea, [data-sheet-body] select';
const CLOSE_BUTTON_SELECTOR = '[data-sheet-close]';
const CHOSEN_FOCUS_SELECTOR = '[data-sheet-focus]';
const LOST_FOCUS_SELECTOR = 'body, :disabled, [inert] *';
const ALERT_SELECTOR = '[role=alert]';
const FOCUS_WITHOUT_SCROLLING: FocusOptions = { preventScroll: true };

export function focusFirstField(dialog: HTMLElement | null): void {
  const target =
    dialog?.querySelector<HTMLElement>(CHOSEN_FOCUS_SELECTOR) ??
    dialog?.querySelector<HTMLElement>(FIRST_FIELD_SELECTOR) ??
    dialog?.querySelector<HTMLElement>(CLOSE_BUTTON_SELECTOR);
  target?.focus(FOCUS_WITHOUT_SCROLLING);
}

function showNewAlert(dialog: HTMLElement, changes: readonly MutationRecord[]): void {
  const added = changes.flatMap(({ addedNodes }) => [...addedNodes]);
  const alert = [...dialog.querySelectorAll(ALERT_SELECTOR)].find((sentence) =>
    added.some((node) => node.contains(sentence)),
  );
  alert?.scrollIntoView({ block: 'nearest' });
}

// @FollowsBlueprint ref-callback-browser-api
export function keepFocusInside(dialog: HTMLElement | null): (() => void) | undefined {
  if (dialog === null) return undefined;
  focusFirstField(dialog);
  const observer = new MutationObserver((changes) => {
    showNewAlert(dialog, changes);
    const focused = document.activeElement ?? document.body;
    const isFocusLost = focused.matches(LOST_FOCUS_SELECTOR);
    if (isFocusLost) dialog.focus(FOCUS_WITHOUT_SCROLLING);
  });
  observer.observe(dialog, {
    attributeFilter: ['disabled', 'inert'],
    childList: true,
    subtree: true,
  });
  return () => observer.disconnect();
}

export function openDialogOnAttach(dialog: HTMLDialogElement | null): void {
  if (dialog === null) return;
  dialog.showModal();
  focusFirstField(dialog);
}
