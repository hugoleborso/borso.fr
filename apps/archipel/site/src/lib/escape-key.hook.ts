import { useEffect } from 'react';

export type EscapeReader = 'layer' | 'band';

/**
 * @Blueprint hook-escape-key-by-reader
 * @BlueprintName Escape Key Read By The Topmost Surface
 * @BlueprintUsage Use for a surface that Escape closes or cancels, so one press reaches the topmost surface only.
 * @BlueprintDescription A layer reads the key on the capture phase and marks it handled, as every open layer did before, and a band under it reads the bubble phase and skips a key a layer already took. Passing null removes the listener, so a component with early returns calls the hook once at its top.
 */
export function useEscapeKey(onEscape: (() => void) | null, reader: EscapeReader): void {
  // eslint-disable-next-line borso/no-use-effect -- synchronises with an external system: the document's keyboard, whose Escape reaches this surface wherever the focus is, and the listener has to go with the surface
  useEffect(() => {
    if (onEscape === null) return undefined;
    const isLayer = reader === 'layer';
    const readKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (isLayer) event.preventDefault();
      else if (event.defaultPrevented) return;
      onEscape();
    };
    document.addEventListener('keydown', readKey, { capture: isLayer });
    return () => {
      document.removeEventListener('keydown', readKey, { capture: isLayer });
    };
  }, [onEscape, reader]);
}
