/** @Feature bars */

import { useLiveQuery } from '@tanstack/react-db';
import { useBandChange } from '../band/band-change.hook';
import { ONLY_ROW } from '../band/band-lists.setup';
import { useBandRead } from '../band/band-read.hook';
import { changeBandRow, readBand } from '../band/band.setup';

// @FollowsBlueprint query-band-read
export function useOutreachTemplate() {
  const { collections } = readBand();
  const { data: template } = useLiveQuery((query) =>
    query.from({ template: collections.outreachTemplate }).findOne(),
  );
  return useBandRead(['outreachTemplate'], template);
}

// @FollowsBlueprint query-band-change
export function useSaveOutreachTemplate() {
  const { outreachTemplate } = readBand().collections;
  return useBandChange(({ body }: { readonly body: string }) =>
    changeBandRow('saveOutreachTemplate', 'outreachTemplate', ONLY_ROW, {
      patch: { body },
      draw: () => {
        outreachTemplate.update(ONLY_ROW, (template) => {
          Object.assign(template, { body });
        });
      },
    }),
  );
}
