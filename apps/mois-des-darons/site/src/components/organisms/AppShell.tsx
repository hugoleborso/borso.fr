/** @Feature shell */

import type { CompetitionPhase } from '@domain/competition.types';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { getPortraitAddress } from '../../lib/api.client';
import { openScreen, type ScreenName, selectScreenTitleKey } from '../../lib/navigation.core';
import { navigateTo } from '../../lib/navigation.store';
import type { SignedInMember } from '../../lib/queries/account.queries';
import { LabelTape } from '../atoms/LabelTape';
import { PegboardPage } from '../atoms/PegboardPage';
import { BottomBar } from './BottomBar';

interface AppShellProps {
  readonly screen: ScreenName;
  readonly phase: CompetitionPhase;
  readonly member: SignedInMember;
  readonly children: ReactNode;
}

// @FollowsBlueprint organism-shell
export function AppShell({ screen, phase, member, children }: AppShellProps) {
  const { t } = useTranslation();
  return (
    <>
      <PegboardPage hasRail>
        <h1 className="mb-5">
          <LabelTape size="lg">{t(selectScreenTitleKey(screen, phase))}</LabelTape>
        </h1>
        {children}
      </PegboardPage>
      <BottomBar
        current={screen}
        phase={phase}
        pseudo={member.pseudo}
        photoAddress={getPortraitAddress(member)}
        onOpen={(opened) => {
          navigateTo(openScreen(opened));
        }}
      />
    </>
  );
}
