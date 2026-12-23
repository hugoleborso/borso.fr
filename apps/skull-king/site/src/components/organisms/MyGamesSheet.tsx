import { useTranslation } from 'react-i18next';
import type { MyGame } from '@site/lib/my-games.core';
import { ScrollList } from '../atoms/ScrollList';
import { Sheet } from '../atoms/Sheet';
import { MyGameCard } from '../molecules/MyGameCard';

export interface MyGamesSheetProps {
  readonly games: readonly MyGame[];
  readonly onOpen: (joinCode: string) => void;
  readonly onClose: () => void;
}

// @FollowsBlueprint organism-presentational
export function MyGamesSheet({ games, onOpen, onClose }: MyGamesSheetProps) {
  const { t } = useTranslation();
  return (
    <Sheet label={t('account.myGames')} closeLabel={t('common.close')} onClose={onClose}>
      <ScrollList className="grid grid-cols-2 gap-2 p-1">
        {games.map((game) => (
          <li key={game.joinCode}>
            <MyGameCard game={game} onOpen={onOpen} />
          </li>
        ))}
      </ScrollList>
    </Sheet>
  );
}
