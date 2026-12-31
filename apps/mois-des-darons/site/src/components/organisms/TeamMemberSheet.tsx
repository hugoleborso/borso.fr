/** @Feature team */

import { useIsSending } from '@borso/shared/query-cache/row-mutation';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type TeamMember,
  useChangeAdmin,
  useGivePassword,
} from '../../lib/queries/members.queries';
import { Button } from '../atoms/Button';
import { FailureNote } from '../atoms/FailureNote';
import { Icon } from '../atoms/Icon';
import { CopyField } from '../molecules/CopyField';
import { Sheet } from '../molecules/Sheet';

interface TeamMemberSheetProps {
  readonly member: TeamMember;
  readonly onClose: () => void;
}

// @FollowsBlueprint organism-mutation-panel
export function TeamMemberSheet({ member, onClose }: TeamMemberSheetProps) {
  const { t } = useTranslation();
  const [isConfirming, setIsConfirming] = useState(false);
  const changeAdmin = useChangeAdmin();
  const givePassword = useGivePassword();
  const { id, pseudo, isAdmin } = member;
  const isGiving = useIsSending(givePassword.sends, id);
  const isChanging = useIsSending(changeAdmin.sends, { memberId: id });

  if (givePassword.data !== undefined) {
    return (
      <Sheet title={pseudo} onClose={onClose}>
        <CopyField label={t('team.new-password')} text={givePassword.data} look="password" />
        <p className="text-sm font-medium text-ink-mute">{t('team.password-once')}</p>
      </Sheet>
    );
  }
  if (isConfirming) {
    return (
      <Sheet title={t('team.new-password')} onClose={onClose}>
        <p className="text-[1.0625rem] font-medium">{t('team.password-warning', { pseudo })}</p>
        <FailureNote failure={givePassword.error} />
        <Button
          size="lg"
          disabled={isGiving}
          onClick={() => {
            givePassword.mutate(id);
          }}
        >
          {t('team.give-password')}
        </Button>
      </Sheet>
    );
  }
  return (
    <Sheet title={pseudo} onClose={onClose}>
      <Button
        variant="strong"
        disabled={isChanging}
        onClick={() => {
          changeAdmin.mutate({ memberId: id, isAdmin: !isAdmin });
        }}
      >
        <Icon name="admin" />
        {isAdmin ? t('team.remove-admin') : t('team.name-admin')}
      </Button>
      <FailureNote failure={changeAdmin.error} />
      <Button
        variant="quiet"
        onClick={() => {
          setIsConfirming(true);
        }}
      >
        <Icon name="password" />
        {t('team.new-password')}
      </Button>
    </Sheet>
  );
}
