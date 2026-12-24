/** @Feature songs */

import { ScrollList } from '../atoms/ScrollList';
import { SongCard, type SongCardProps } from './SongCard';

export interface CatalogListProps {
  readonly songs: readonly SongCardProps[];
}

// @FollowsBlueprint organism-presentational
export function CatalogList({ songs }: CatalogListProps): JSX.Element {
  return (
    <ScrollList
      isMovedByPage
      className="flex flex-col lg:grid lg:grid-cols-[repeat(auto-fill,minmax(22rem,1fr))] lg:gap-3"
    >
      {songs.map((song) => (
        <li key={song.id}>
          <SongCard {...song} />
        </li>
      ))}
    </ScrollList>
  );
}
