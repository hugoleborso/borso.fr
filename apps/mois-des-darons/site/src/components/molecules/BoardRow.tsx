import { useTranslation } from 'react-i18next';
import { BoardSketch, type SketchBlock } from '../atoms/BoardSketch';
import { ListRow } from '../atoms/ListRow';

const LABEL_KEY_BY_STATE = {
  waiting: 'boards.state.waiting',
  refused: 'boards.state.refused',
  draft: 'boards.state.draft',
  published: null,
} as const;

export type BoardState = keyof typeof LABEL_KEY_BY_STATE;

interface BoardRowProps {
  readonly name: string;
  readonly authorPseudo: string;
  readonly state: BoardState;
  readonly blocks: readonly SketchBlock[];
  readonly onOpen: () => void;
}

// @FollowsBlueprint molecule-presentational
export function BoardRow({ name, authorPseudo, state, blocks, onOpen }: BoardRowProps) {
  const { t } = useTranslation();
  const stateKey = LABEL_KEY_BY_STATE[state];
  return (
    <ListRow
      leading={<BoardSketch blocks={blocks} />}
      title={name === '' ? t('boards.unnamed') : name}
      detail={authorPseudo}
      end={
        stateKey === null ? undefined : (
          <span className="font-sans text-[0.9375rem] leading-tight font-bold whitespace-nowrap">
            {t(stateKey)}
          </span>
        )
      }
      onOpen={onOpen}
    />
  );
}
