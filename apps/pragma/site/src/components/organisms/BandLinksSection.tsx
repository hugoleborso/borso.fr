/** @Feature band */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { lockFormDuring, whenSaved } from '../../lib/saving-follow-up.setup';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { IconButton } from '../atoms/IconButton';
import { ConfirmDialog } from '../molecules/ConfirmDialog';
import { PinnedControls } from '../atoms/PinnedControls';
import { RecordName } from '../atoms/RecordName';
import {
  type BandLinkRecord,
  useAddBandLink,
  useBandLinks,
  useDeleteBandLink,
} from '../../lib/queries/band-links.queries';
import type { BandLinkFormValues } from './band-link-form.core';
import { readAddressHost } from './band-link-form.core';
import { BandLinkFormSheet } from './BandLinkFormSheet';
import { useNewRecordId } from '../molecules/new-record-id.hook';

const ROW_LINK_CLASS =
  'flex min-h-11 min-w-0 flex-1 items-center gap-3 py-3 text-body text-ink no-underline ' +
  'hover:bg-hover focus-visible:outline-3 focus-visible:outline-focus';

export interface BandLinksSectionProps {
  readonly pinnedArea: HTMLElement | null;
}

// @FollowsBlueprint organism-query-owning
export function BandLinksSection({ pinnedArea }: BandLinksSectionProps): JSX.Element {
  const { t } = useTranslation();
  const list = useBandLinks();
  const add = useAddBandLink();
  const newLink = useNewRecordId();
  const remove = useDeleteBandLink();
  const [isAdding, setIsAdding] = useState(false);
  const [linkToDelete, setLinkToDelete] = useState<BandLinkRecord | null>(null);

  const saveLink = async (values: BandLinkFormValues): Promise<void> => {
    await whenSaved(lockFormDuring(add.mutateAsync({ id: newLink.id, ...values })), () =>
      setIsAdding(false),
    );
  };

  return (
    <section>
      <PinnedControls area={pinnedArea}>
        <Button
          icon="plus"
          variant="secondary"
          className="self-start"
          onClick={() => {
            newLink.renew();
            setIsAdding(true);
          }}
        >
          {t('bandLinks.add')}
        </Button>
      </PinnedControls>
      <ul className="m-0 list-none divide-y divide-rule p-0" aria-label={t('bandLinks.title')}>
        {list.data?.bandLinks.map((bandLink) => (
          <li key={bandLink.id} className="flex items-center gap-2">
            <a
              href={bandLink.url}
              target="_blank"
              rel="noopener noreferrer"
              className={ROW_LINK_CLASS}
            >
              <Icon name="link" className="text-accent" />
              <span className="flex min-w-0 flex-col">
                <RecordName name={bandLink.label} />
                <span className="break-words text-meta text-ink-soft">
                  {readAddressHost(bandLink.url)}
                </span>
              </span>
              <Icon name="external" className="ml-auto shrink-0 text-ink-faint" />
            </a>
            <IconButton
              icon="trash"
              variant="danger"
              label={t('bandLinks.delete')}
              onClick={() => setLinkToDelete(bandLink)}
            />
          </li>
        ))}
      </ul>
      {isAdding ? <BandLinkFormSheet onSave={saveLink} onClose={() => setIsAdding(false)} /> : null}
      {linkToDelete === null ? null : (
        <ConfirmDialog
          question={t('bandLinks.deleteConfirm', { label: linkToDelete.label })}
          confirmLabel={t('bandLinks.delete')}
          onConfirm={() => {
            remove.mutate({ id: linkToDelete.id });
            setLinkToDelete(null);
          }}
          onCancel={() => setLinkToDelete(null)}
        />
      )}
    </section>
  );
}
