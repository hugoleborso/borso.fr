import type { DraftEvent } from './board-draft.core';
import type { SettingsPatch } from './component-wishes.core';

const TYPING_DELAY_MILLISECONDS = 600;

const TYPED_SETTINGS = new Set<string>([
  'title',
  'text',
  'onText',
  'offText',
  'threshold',
] satisfies readonly (keyof SettingsPatch)[]);

function isTyped(event: DraftEvent): boolean {
  if (event.type === 'rename') return true;
  return event.type === 'change' && Object.keys(event.patch).some((key) => TYPED_SETTINGS.has(key));
}

// @FollowsBlueprint core-decision
export function selectSaveDelay(event: DraftEvent): number | null {
  return isTyped(event) ? TYPING_DELAY_MILLISECONDS : null;
}
