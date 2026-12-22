/** @DependsOnExternal browser-image-decoding */
import figureBodies from '@site/assets/figure-bodies.webp';
import figureShadows from '@site/assets/figure-shadows.webp';
import { useSyncExternalStore } from 'react';

export const FIGURE_SHEETS = { bodies: figureBodies, shadows: figureShadows } as const;

const listeners = new Set<() => void>();
let heldInMemory: readonly (HTMLImageElement | null)[] | null = null;

async function decodeSheet(source: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = source;
  await image.decode();
  return image;
}

function isDecodingKnown(): boolean {
  return 'decode' in HTMLImageElement.prototype;
}

export async function prepareFigureImages(): Promise<void> {
  heldInMemory = await Promise.all(
    Object.values(FIGURE_SHEETS).map((source) => decodeSheet(source).catch(() => null)),
  );
  listeners.forEach((listener) => listener());
}

function subscribeToFigureImages(onStoreChange: () => void): () => void {
  listeners.add(onStoreChange);
  return () => {
    listeners.delete(onStoreChange);
  };
}

function areFigureImagesReady(): boolean {
  return heldInMemory !== null || !isDecodingKnown();
}

// @FollowsBlueprint hook-external-store
export function useAreFigureImagesReady(): boolean {
  return useSyncExternalStore(subscribeToFigureImages, areFigureImagesReady, areFigureImagesReady);
}
