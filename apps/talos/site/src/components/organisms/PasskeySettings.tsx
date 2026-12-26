import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BottomSheet } from '../atoms/BottomSheet';
import { Button } from '../atoms/Button';
import { Card } from '../atoms/Card';
import { Icon } from '../atoms/Icon';
import { Notice } from '../atoms/Notice';
import { ScrollingList } from '../atoms/ScrollingList';
import { SectionTitle } from '../atoms/SectionTitle';
import { PasskeyRow } from '../molecules/PasskeyRow';
import { QueryState } from '../molecules/QueryState';
import { SheetOpener } from '../molecules/SheetOpener';
import { DISPLAY_LOCALE, formatDayWithYear } from '../../lib/calendar-day.utils';
import { isPasskeySupported } from '../../lib/passkey.adapter';
import { useAddPasskey, usePasskeys, useRemovePasskey } from '../../lib/queries/passkey.queries';
import { canRemovePasskey, toLocalIsoDay } from './passkey-settings.core';

// @FollowsBlueprint organism-mutation-panel
export function PasskeySettings(): JSX.Element {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const passkeys = usePasskeys();
  const addPasskey = useAddPasskey();
  const removePasskey = useRemovePasskey();
  const registeredPasskeys = passkeys.data?.items ?? [];
  const isRemovable = canRemovePasskey(registeredPasskeys.length);
  const isAddingSupported = isPasskeySupported();
  const title = t('settings.passkeys.title');
  if (passkeys.data === undefined) {
    return (
      <Card className="py-(--room)">
        <SectionTitle>{title}</SectionTitle>
        <QueryState
          layout="row"
          isPending={passkeys.isPending}
          onRetry={() => void passkeys.refetch()}
        />
      </Card>
    );
  }
  const closeSheet = (): void => setIsOpen(false);

  return (
    <>
      <SheetOpener label={title} count={registeredPasskeys.length} onOpen={() => setIsOpen(true)} />
      {isOpen ? (
        <BottomSheet title={title} closeLabel={t('common.close')} onClose={closeSheet}>
          <ScrollingList>
            {registeredPasskeys.map((passkey, index) => {
              const date = formatDayWithYear(toLocalIsoDay(passkey.createdAt), DISPLAY_LOCALE);
              return (
                <PasskeyRow
                  key={passkey.id}
                  title={t('settings.passkeys.item', { rank: index + 1 })}
                  addedOnLabel={t('settings.passkeys.added-on', { date })}
                  removeLabel={t('settings.passkeys.remove-label', { date })}
                  isRemovable={isRemovable}
                  onRemove={() => {
                    removePasskey.mutate(passkey.id);
                    closeSheet();
                  }}
                />
              );
            })}
          </ScrollingList>
          {isAddingSupported ? (
            <Button
              variant="secondary"
              className="w-full shrink-0 mt-3"
              disabled={addPasskey.isPending}
              onClick={() => {
                addPasskey.mutate();
                closeSheet();
              }}
            >
              <Icon name="plus" size={18} />
              {t('settings.passkeys.add')}
            </Button>
          ) : (
            <div className="mt-3">
              <Notice>{t('auth.unsupported')}</Notice>
            </div>
          )}
        </BottomSheet>
      ) : null}
    </>
  );
}
