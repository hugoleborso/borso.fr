/** @Feature band */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { IconButton } from '../atoms/IconButton';
import { ConfirmDialog } from '../molecules/ConfirmDialog';
import { PinnedControls } from '../atoms/PinnedControls';
import { ScrollList } from '../atoms/ScrollList';
import {
  type BandLinkRecord,
  useAddBandLink,
  useBandLinks,
  useDeleteBandLink,
} from '../../lib/queries/band-links.queries';
import type { BandLinkFormValues } from './band-link-form.core';
import { readAddressHost } from './band-link-form.core';
import { BandLinkFormSheet } from './BandLinkFormSheet';

const ROW_LINK_CLASS =
  'flex min-h-11 min-w-0 flex-1 items-center gap-3 py-3 text-body text-ink no-underline ' +
  'hover:bg-hover focus-visible:outline-3 focus-visible:outline-focus';
const NO_LINKS: readonly BandLinkRecord[] = [];

export interface BandLinksSectionProps {
  readonly pinnedArea: HTMLElement | null;
}

// @FollowsBlueprint organism-query-owning
export function BandLinksSection({ pinnedArea }: BandLinksSectionProps): JSX.Element {
  const { t } = useTranslation();
  const list = useBandLinks();
  const add = useAddBandLink();
  const remove = useDeleteBandLink();
  const [isAdding, setIsAdding] = useState(false);
  const [linkToDelete, setLinkToDelete] = useState<BandLinkRecord | null>(null);
  const bandLinks = list.data?.bandLinks ?? NO_LINKS;
  const hasFailed = list.isError || remove.isError;

  const saveLink = async (values: BandLinkFormValues): Promise<void> => {
    await add.mutateAsync({ id: crypto.randomUUID(), ...values });
    setIsAdding(false);
  };

  return (
    <section>
      <PinnedControls area={pinnedArea}>
        <Button
          icon="plus"
          variant="secondary"
          className="self-start"
          onClick={() => setIsAdding(true)}
        >
          {t('bandLinks.add')}
        </Button>
      </PinnedControls>
      {hasFailed ? (
        <p className="m-0 text-meta text-danger" role="alert">
          {t('bandLinks.failed')}
        </p>
      ) : null}
      <ScrollList isMovedByPage className="divide-y divide-rule" label={t('bandLinks.title')}>
        {bandLinks.map((bandLink) => (
          <li key={bandLink.id} className="flex items-center gap-2">
            <a
              href={bandLink.url}
              target="_blank"
              rel="noopener noreferrer"
              className={ROW_LINK_CLASS}
            >
              <Icon name="link" className="text-accent" />
              <span className="flex min-w-0 flex-col">
                <span className="break-words">{bandLink.label}</span>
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
      </ScrollList>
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
