/** @Feature account */

import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { Competition, SignedInMember } from '../../lib/queries/account.queries';
import { PageBody } from '../atoms/PageBody';
import { SegmentedChoice } from '../atoms/SegmentedChoice';
import { PageHeader } from '../molecules/PageHeader';
import { AssistantConnections } from './AssistantConnections';
import { canBeAlerted, type MeView, selectPanelBesideMe } from './me-view.core';
import { MeSettings } from './MeSettings';
import { OwnPoster } from './OwnPoster';
import { TeamPanel } from './TeamPanel';

interface MeBoardProps {
  readonly member: SignedInMember;
  readonly phase: Competition['phase'];
  readonly view: MeView;
  readonly onOpen: (view: MeView) => void;
  readonly onSwitch: (view: MeView) => void;
  readonly onSignedOut: () => void;
}

// @FollowsBlueprint organism-presentational
export function MeBoard({ member, phase, view, onOpen, onSwitch, onSignedOut }: MeBoardProps) {
  const { t } = useTranslation();
  const { isAdmin } = member;
  const isMe = view === 'me';
  const isAssistant = view === 'assistant';
  const panel = selectPanelBesideMe(view, isAdmin);

  const isTeamPanel = panel === 'team';

  return (
    <PageBody>
      <div className="flex flex-auto flex-col lg:grid lg:grid-cols-[minmax(0,0.62fr)_minmax(0,1fr)] lg:gap-8 lg:pt-2">
        <section className={clsx('flex-col lg:flex', isAssistant ? 'hidden' : 'flex')}>
          <OwnPoster member={member} phase={phase} />
          {isAdmin ? (
            <div className="lg:hidden">
              <SegmentedChoice
                variant="tabs"
                legend={t('me.views')}
                options={[
                  { value: 'me', label: t('screen.me') },
                  { value: 'team', label: t('me.team') },
                ]}
                value={isMe ? 'me' : 'team'}
                onChange={onSwitch}
              />
            </div>
          ) : null}
          <div className={clsx(isMe ? null : 'hidden lg:block')}>
            <MeSettings
              canBeAlerted={canBeAlerted(isAdmin, phase)}
              onOpenAssistant={() => {
                onOpen('assistant');
              }}
              onSignedOut={onSignedOut}
            />
          </div>
        </section>
        <section className={clsx('flex-auto flex-col lg:flex lg:pt-6', isMe ? 'hidden' : 'flex')}>
          {isAssistant ? (
            <div className="lg:hidden">
              <PageHeader
                title={t('screen.assistant')}
                onBack={() => {
                  onSwitch('me');
                }}
              />
            </div>
          ) : null}
          <div className="hidden lg:block">
            {isAdmin ? (
              <SegmentedChoice
                variant="tabs"
                legend={t('me.views')}
                options={[
                  { value: 'team', label: t('me.team') },
                  { value: 'assistant', label: t('screen.assistant') },
                ]}
                value={panel}
                onChange={onSwitch}
              />
            ) : (
              <h2 className="flex min-h-12 items-center bg-ink px-5 font-bold text-paper">
                {t('screen.assistant')}
              </h2>
            )}
          </div>
          <div className="flex flex-auto flex-col bg-paper">
            {isTeamPanel ? <TeamPanel ownId={member.id} phase={phase} /> : <AssistantConnections />}
          </div>
        </section>
      </div>
    </PageBody>
  );
}
