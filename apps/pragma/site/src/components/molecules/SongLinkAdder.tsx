/** @Feature songs */

import { useForm } from '@borso/shared/form/form';
import type { JSX, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { Input } from '../atoms/Input';

interface SongLinkAdderProps {
  readonly newLinkUrl: string;
  readonly setNewLinkUrl: (value: string) => void;
  readonly onAdd: () => void;
  readonly children: ReactNode;
}

// @FollowsBlueprint organism-presentational
export function SongLinkAdder({
  newLinkUrl,
  setNewLinkUrl,
  onAdd,
  children,
}: SongLinkAdderProps): JSX.Element {
  const { t } = useTranslation();
  const form = useForm({
    defaultValues: { url: '' },
    validators: {
      onSubmit: () =>
        newLinkUrl.trim() === '' ? { fields: { url: t('catalog.linkMissing') } } : undefined,
    },
    onSubmit: onAdd,
  });
  return (
    <fieldset className="flex min-h-36 min-w-0 flex-col border border-rule rounded-md p-3">
      <legend className="text-label tracking-wider uppercase text-ink-soft font-medium px-2">
        {t('catalog.linksTitle')}
      </legend>
      <div className="flex shrink-0 gap-2">
        <form.Field name="url">
          {() => (
            <Input
              type="url"
              placeholder={t('catalog.linkPlaceholder')}
              value={newLinkUrl}
              onChange={(event) => setNewLinkUrl(event.target.value)}
            />
          )}
        </form.Field>
        <Button variant="secondary" icon="plus" onClick={() => void form.handleSubmit()}>
          {t('common.add')}
        </Button>
      </div>
      {children}
    </fieldset>
  );
}
