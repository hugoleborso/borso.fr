import { useState } from 'react';
import { Show } from '../atoms/Show';
import { PasswordResetLinkForm } from './PasswordResetLinkForm';
import { PasswordSignInForm } from './PasswordSignInForm';

interface PasswordAccessProps {
  readonly isLatestAction: boolean;
  readonly onAttempt: () => void;
  readonly onSignedIn?: () => void;
}

// @FollowsBlueprint organism-mutation-panel
export function PasswordAccess({ isLatestAction, onAttempt, onSignedIn }: PasswordAccessProps) {
  const [email, setEmail] = useState('');
  const [isForgotten, setIsForgotten] = useState(false);

  return (
    <>
      <Show when={!isForgotten}>
        <PasswordSignInForm
          initialEmail={email}
          onForgotten={(typedEmail) => {
            setEmail(typedEmail);
            setIsForgotten(true);
          }}
          isLatestAction={isLatestAction}
          onAttempt={onAttempt}
          onSignedIn={onSignedIn}
        />
      </Show>
      <Show when={isForgotten}>
        <PasswordResetLinkForm
          initialEmail={email}
          isLatestAction={isLatestAction}
          onAttempt={onAttempt}
          onBack={() => {
            setIsForgotten(false);
          }}
        />
      </Show>
    </>
  );
}
