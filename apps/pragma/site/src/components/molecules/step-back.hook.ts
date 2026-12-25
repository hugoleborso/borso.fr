import type { MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNavigateTo } from '../../lib/navigation.hook';
import { readPreviousEntryUrl } from '../../lib/page-location.adapter';
import { isParentEntry, selectBackLinkMove } from './back-link.core';

const ONE_ENTRY_BACK = -1;

export type ReturnTo = (parentPath: string) => void;
export type StepBackHandler = (event: MouseEvent<HTMLAnchorElement>) => void;

export function useStepBackTo(parentPath: string): StepBackHandler {
  const navigate = useNavigate();
  return (event) => {
    if (selectBackLinkMove(event, readPreviousEntryUrl(), parentPath) === 'follow-link') return;
    event.preventDefault();
    void navigate(ONE_ENTRY_BACK);
  };
}

export function useReturnTo(): ReturnTo {
  const navigate = useNavigate();
  const navigateTo = useNavigateTo();
  return (parentPath) => {
    const isParentBehind = isParentEntry(readPreviousEntryUrl(), parentPath);
    if (isParentBehind) {
      void navigate(ONE_ENTRY_BACK);
      return;
    }
    navigateTo(parentPath, { replace: true });
  };
}
