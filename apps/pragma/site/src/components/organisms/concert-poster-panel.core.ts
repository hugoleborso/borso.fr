/** @Feature concert-registrations */

import type { ParseKeys } from 'i18next';
import {
  PosterRefusal,
  type PosterRefusalKey,
} from '../../routes/concerts/concert-public-page.core';

export interface PosterPanelFacts {
  readonly posterUrl: string | null;
  readonly fileRefusal: PosterRefusalKey | null;
  readonly sendError: unknown;
  readonly isSending: boolean;
  readonly isOnline: boolean;
}

export interface PosterPanelView {
  readonly chooseKey: ParseKeys;
  readonly isChooseDisabled: boolean;
  readonly refusalKey: PosterRefusalKey | null;
}

// @FollowsBlueprint core-view-projection
export function describePosterPanel(facts: PosterPanelFacts): PosterPanelView {
  const sendRefusal = facts.sendError instanceof PosterRefusal ? facts.sendError.refusalKey : null;
  return {
    chooseKey: facts.posterUrl === null ? 'sessions.posterAdd' : 'sessions.posterReplace',
    isChooseDisabled: facts.isSending || !facts.isOnline,
    refusalKey: facts.fileRefusal ?? sendRefusal,
  };
}
