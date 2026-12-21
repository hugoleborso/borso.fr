import { type Language, selectNextLanguage } from '@site/lib/device-profile.core';
import { loadProfile, saveProfile } from '@site/lib/device-profile.store';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

export interface DeviceLanguage {
  readonly language: Language;
  readonly switchLanguage: () => void;
}

// @FollowsBlueprint hook-stateful-helper
export function useDeviceLanguage(): DeviceLanguage {
  const { i18n } = useTranslation();
  const [language, setLanguage] = useState<Language>(() => loadProfile().language);
  function switchLanguage(): void {
    const next = selectNextLanguage(language);
    saveProfile({ language: next });
    setLanguage(next);
    void i18n.changeLanguage(next);
  }
  return { language, switchLanguage };
}
