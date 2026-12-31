/** @Feature transitions */

import { useLiveQuery } from '@tanstack/react-db';
import { useMemo } from 'react';
import { useBandChange } from '../band/band-change.hook';
import { joinKey } from '../band/band-lists.setup';
import { useBandRead } from '../band/band-read.hook';
import { changeBand, readBand } from '../band/band.setup';

interface SavedNote {
  readonly a: string;
  readonly b: string;
  readonly comment: string;
  readonly seen: { readonly comment: string | null };
}

// @FollowsBlueprint query-band-read
export function useTransitionCommentsList() {
  const { collections } = readBand();
  const { data: comments } = useLiveQuery((query) =>
    query.from({ note: collections.transitionNotes }),
  );
  return useBandRead(
    ['transitionNotes'],
    useMemo(() => ({ comments }), [comments]),
  );
}

// @FollowsBlueprint query-band-change
export function useSaveTransitionComment() {
  const { transitionNotes } = readBand().collections;
  return useBandChange(
    ({ a, b, comment, seen }: SavedNote) =>
      changeBand(
        'saveTransitionNote',
        () => {
          const key = joinKey(a, b);
          const isNoted = transitionNotes.has(key);
          const updatedAt = new Date().toISOString();
          if (!isNoted) {
            transitionNotes.insert({ songAId: a, songBId: b, comment, updatedAt });
            return;
          }
          const isUnchanged = transitionNotes.get(key)?.comment === comment;
          if (isUnchanged) return;
          transitionNotes.update(key, (note) => {
            Object.assign(note, { comment, updatedAt });
          });
        },
        { seen },
      ),
    { content: ['comment'] },
  );
}
