import { i18next } from '@/i18n/i18n';
import type { ParseKeys, TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import type { TextRef } from './training-card.types';
import { selectTrainingText } from './training-view.core';

function isTranslationKey(key: string): key is ParseKeys {
  return i18next.exists(key);
}

function translateKnownKey(
  translate: TFunction,
  key: string,
  values: Record<string, string | number>,
): string {
  const knownKey = [key].find((candidate) => isTranslationKey(candidate));
  return knownKey === undefined ? key : translate(knownKey, values);
}

// @FollowsBlueprint hook-stateless-callback
export function useTrainingText(): (ref: TextRef) => string {
  const { t, i18n } = useTranslation();
  return (ref) =>
    selectTrainingText(ref, i18n.language, (key, values) => translateKnownKey(t, key, values));
}
