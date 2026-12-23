/** @Feature auth */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isPasskeySupported } from '../../lib/passkey.adapter';
import { PinnedControls } from '../atoms/PinnedControls';
import { SegmentedChoice } from '../molecules/SegmentedChoice';
import { AssistantGrantList } from './AssistantGrantList';
import { AssistantInstallList } from './AssistantInstallList';
import { PasskeysCard } from './PasskeysCard';

export interface SignInSettingsProps {
  readonly pinnedArea: HTMLElement | null;
}

type SignInPart = 'quick' | 'connect' | 'connected';

const PART_LABEL_KEY = {
  quick: 'account.signInParts.quick',
  connect: 'account.signInParts.connect',
  connected: 'account.signInParts.connected',
} as const satisfies Readonly<Record<SignInPart, string>>;
const PART_CONTENT: Readonly<Record<SignInPart, () => JSX.Element | null>> = {
  quick: PasskeysCard,
  connect: AssistantInstallList,
  connected: AssistantGrantList,
};
const ASSISTANT_PARTS: readonly SignInPart[] = ['connect', 'connected'];
const EVERY_PART: readonly SignInPart[] = ['quick', ...ASSISTANT_PARTS];

// @FollowsBlueprint organism-presentational
export function SignInSettings({ pinnedArea }: SignInSettingsProps): JSX.Element {
  const { t } = useTranslation();
  const parts = isPasskeySupported() ? EVERY_PART : ASSISTANT_PARTS;
  const [pickedPart, setPart] = useState<SignInPart>('quick');
  const part = parts.includes(pickedPart) ? pickedPart : 'connect';
  const Content = PART_CONTENT[part];
  return (
    <>
      <PinnedControls area={pinnedArea}>
        <SegmentedChoice
          legend={t('account.sections.signIn')}
          options={parts.map((option) => ({ value: option, label: t(PART_LABEL_KEY[option]) }))}
          value={part}
          onChange={setPart}
        />
      </PinnedControls>
      <Content />
    </>
  );
}
