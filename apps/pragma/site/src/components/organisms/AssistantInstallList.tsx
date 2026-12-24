/** @Feature auth */

import type { ParseKeys } from 'i18next';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { API_BASE } from '../../lib/api.client';
import {
  type AssistantInstallationId,
  listAssistantInstallations,
} from '../../lib/assistant-install.utils';
import { readPageOrigin } from '../../lib/page-location.adapter';
import type { BrandName } from '../atoms/BrandLogo';
import { Card } from '../atoms/Card';
import { InstallCommandBlock } from '../molecules/InstallCommandBlock';

interface InstallationPresentation {
  readonly label: ParseKeys;
  readonly brand: BrandName;
}

const INSTALLATION_PRESENTATION: Readonly<
  Record<AssistantInstallationId, InstallationPresentation>
> = {
  'claude-code': { label: 'account.assistants.claudeCodeLabel', brand: 'claude' },
  vibe: { label: 'account.assistants.vibeLabel', brand: 'mistral' },
  copilot: { label: 'account.assistants.copilotLabel', brand: 'copilot' },
  gemini: { label: 'account.assistants.geminiLabel', brand: 'gemini' },
};

// @FollowsBlueprint organism-presentational
export function AssistantInstallList(): JSX.Element {
  const { t } = useTranslation();
  const installations = listAssistantInstallations({
    apiBase: API_BASE,
    pageOrigin: readPageOrigin(),
  });
  return (
    <Card className="px-4 py-2 sm:px-6">
      <ul
        aria-label={t('account.assistants.title')}
        className="list-none p-0 m-0 flex flex-col divide-y divide-rule"
      >
        {installations.map((installation) => (
          <InstallCommandBlock
            key={installation.id}
            brand={INSTALLATION_PRESENTATION[installation.id].brand}
            label={t(INSTALLATION_PRESENTATION[installation.id].label)}
            snippet={installation.snippet}
          />
        ))}
      </ul>
    </Card>
  );
}
