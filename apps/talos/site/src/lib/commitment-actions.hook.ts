import { useTranslation } from 'react-i18next';
import { type ActionSheetAction, openActionSheet } from './action-sheet.hook';
import { useDeleteCommitment } from './queries/commitments.queries';

export interface CommitmentSheetTarget {
  readonly path: string;
  readonly onOpen: () => void;
}

// @FollowsBlueprint hook-stateless-callback
export function useCommitmentSheetActions(): (
  target: CommitmentSheetTarget,
) => ActionSheetAction[] {
  const { t } = useTranslation();
  const deleteCommitment = useDeleteCommitment();
  const askDeletion = (path: string): void => {
    openActionSheet({
      title: t('commitments.delete.question'),
      subject: { kind: 'commitment', path },
      isDiscussable: false,
      actions: [
        {
          labelKey: 'commitments.delete.confirm',
          icon: 'remove',
          onSelect: () => deleteCommitment.mutate({ path }),
        },
      ],
    });
  };
  return (target) => [
    { labelKey: 'discuss.action.open', icon: 'open', onSelect: target.onOpen },
    {
      labelKey: 'commitments.delete.ask',
      icon: 'remove',
      onSelect: () => askDeletion(target.path),
    },
  ];
}
