import { useState } from 'react';
import { Show } from '../atoms/Show';
import { PasswordResetLinkForm } from './PasswordResetLinkForm';
import { PasswordSignInForm } from './PasswordSignInForm';

interface PasswordAccessProps {
  readonly onSignedIn?: () => void;
}

// @FollowsBlueprint organism-mutation-panel
export function PasswordAccess({ onSignedIn }: PasswordAccessProps) {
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
          onSignedIn={onSignedIn}
        />
      </Show>
      <Show when={isForgotten}>
        <PasswordResetLinkForm
          initialEmail={email}
          onBack={() => {
            setIsForgotten(false);
          }}
        />
      </Show>
    </>
  );
}
