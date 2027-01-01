/** @DependsOnExternal browser-location */

import {
  isReadableSheet,
  leaveRoomForOffer,
  NEW_VERSION_EVENT,
  OFFER_ATTRIBUTE,
} from './reload-offer.core';

const KEPT_REACHABLE_UNDER_SHEETS = 'data-react-aria-top-layer';
const PRESS_IS_OVER_MS = 400;

function reloadPage(): void {
  globalThis.location.reload();
}

function leaveRoomInRules(rules: CSSRuleList): void {
  for (const rule of rules) {
    if (rule instanceof CSSGroupingRule) leaveRoomInRules(rule.cssRules);
    if (!(rule instanceof CSSStyleRule)) continue;
    const roomy = leaveRoomForOffer(rule.selectorText, rule.style.cssText);
    if (roomy !== null) rule.style.cssText = roomy;
  }
}

function leaveRoomInPage(): void {
  const { origin } = globalThis.location;
  const own = [...document.styleSheets].filter(({ href }) => isReadableSheet(href, origin));
  for (const sheet of own) leaveRoomInRules(sheet.cssRules);
}

function buildOffer(label: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.toggleAttribute(OFFER_ATTRIBUTE, true);
  button.setAttribute(KEPT_REACHABLE_UNDER_SHEETS, 'true');
  button.addEventListener('click', reloadPage);
  return button;
}

function keepInTopSheet(button: HTMLButtonElement): void {
  const move = (): void => {
    const place = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body;
    const isThere = button.parentElement === place;
    if (isThere) return;
    place.append(button);
  };
  move();
  new MutationObserver(move).observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributeFilter: ['open'],
  });
}

// @FollowsBlueprint adapter-external-service
export function offerReload(readLabel: () => string): () => void {
  const offer = (): void => {
    const isOffered = document.querySelector(`[${OFFER_ATTRIBUTE}]`) !== null;
    if (isOffered) return;
    const isTyping = document.querySelector(':read-write:focus') !== null;
    if (isTyping) {
      document.addEventListener('focusout', offerOncePressed, { once: true });
      return;
    }
    leaveRoomInPage();
    keepInTopSheet(buildOffer(readLabel()));
  };
  const offerOncePressed = (): void => {
    setTimeout(offer, PRESS_IS_OVER_MS);
  };
  if (typeof document !== 'undefined') globalThis.addEventListener(NEW_VERSION_EVENT, offer);
  return offer;
}
