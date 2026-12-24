import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { BottomSheet } from '../atoms/BottomSheet';
import { Chip } from '../atoms/Chip';
import { ScrollingList } from '../atoms/ScrollingList';
import { buildPageHref } from '../../lib/wikilinks.core';
import { splitRecipients } from './draft-board.core';

export interface DraftRecipient {
  readonly name: string;
  readonly page?: string;
}

export interface DraftRecipientsProps {
  readonly recipients: readonly DraftRecipient[];
  readonly droppedCount: number;
}

const CHIP_CLASS_NAME = 'h-auto min-h-6 min-w-0 max-w-full py-0.5 whitespace-normal';
const CHIP_LINK_CLASS_NAME = 'inline-flex items-center min-w-0 max-w-full min-h-11 no-underline';

function RecipientChip({ recipient }: { readonly recipient: DraftRecipient }): JSX.Element {
  if (recipient.page === undefined) {
    return (
      <Chip tone="neutral" className={CHIP_CLASS_NAME}>
        {recipient.name}
      </Chip>
    );
  }
  return (
    <Link to={buildPageHref(recipient.page)} className={CHIP_LINK_CLASS_NAME}>
      <Chip tone="bronze" className={CHIP_CLASS_NAME}>
        {recipient.name}
      </Chip>
    </Link>
  );
}

// @FollowsBlueprint organism-presentational
export function DraftRecipients({ recipients, droppedCount }: DraftRecipientsProps): JSX.Element {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const { shown, hiddenCount } = splitRecipients(recipients, droppedCount);
  const label = t('drafts.recipients', { count: recipients.length });
  return (
    <>
      {shown.map((recipient) => (
        <RecipientChip key={recipient.name} recipient={recipient} />
      ))}
      {hiddenCount === null ? null : (
        <button
          type="button"
          aria-label={label}
          onClick={() => setIsOpen(true)}
          className="inline-flex items-center justify-center min-w-11 min-h-11 p-0 border-0 bg-transparent cursor-pointer"
        >
          <Chip tone="strong">+{hiddenCount}</Chip>
        </button>
      )}
      {isOpen ? (
        <BottomSheet title={label} closeLabel={t('common.close')} onClose={() => setIsOpen(false)}>
          <ScrollingList>
            {recipients.map((recipient) => (
              <li key={recipient.name} className="flex items-center min-h-11 py-1">
                <RecipientChip recipient={recipient} />
              </li>
            ))}
          </ScrollingList>
        </BottomSheet>
      ) : null}
    </>
  );
}
