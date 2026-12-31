/** @DependsOnExternal browser-document */

const OFFER_ATTRIBUTE = 'data-reload-offer';
const KEPT_REACHABLE_UNDER_SHEETS = 'data-react-aria-top-layer';

function reloadPage(): void {
  globalThis.location.reload();
}

// @FollowsBlueprint adapter-external-service
export function offerReload(readLabel: () => string): () => void {
  return () => {
    const isOffered = document.querySelector(`[${OFFER_ATTRIBUTE}]`) !== null;
    if (isOffered) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = readLabel();
    button.toggleAttribute(OFFER_ATTRIBUTE, true);
    button.setAttribute(KEPT_REACHABLE_UNDER_SHEETS, 'true');
    button.addEventListener('click', reloadPage);
    document.body.append(button);
  };
}
