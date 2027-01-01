export const NEW_VERSION_EVENT = 'new-version-told';
export const OFFER_ATTRIBUTE = 'data-reload-offer';

const ROOM = 'var(--reload-offer-room, 0px)';
const SCREEN_HEIGHT = /(?<![\w#.-])(-?\d*\.?\d+)[ds]vh\b/gu;
const NOTCH = /env\(\s*safe-area-inset-top\b[^()]*\)/gu;

const OWN_LOOK = new RegExp(String.raw`\[${OFFER_ATTRIBUTE}\]\)?$`, 'u');

// @FollowsBlueprint core-decision
export function isReadableSheet(href: string | null, origin: string): boolean {
  return href === null || new URL(href).origin === origin;
}

// @FollowsBlueprint core-decision
export function leaveRoomForOffer(selector: string, declarations: string): string | null {
  const roomy = declarations
    .replaceAll(
      SCREEN_HEIGHT,
      (height, share: string) => `calc(${height} - ${share} * ${ROOM} / 100)`,
    )
    .replaceAll(NOTCH, (notch) => `max(0px, ${notch} - ${ROOM})`);
  return roomy === declarations || OWN_LOOK.test(selector) ? null : roomy;
}
