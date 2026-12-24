class JsdomAnimationEvent extends Event {
  constructor(type, init = {}) {
    super(type, init);
    this.animationName = init.animationName ?? '';
    this.elapsedTime = init.elapsedTime ?? 0;
    this.pseudoElement = init.pseudoElement ?? '';
  }
}

if (typeof globalThis.AnimationEvent === 'undefined') {
  globalThis.AnimationEvent = JsdomAnimationEvent;
}

if (globalThis.Range !== undefined && globalThis.Range.prototype.getClientRects === undefined) {
  globalThis.Range.prototype.getClientRects = () => [];
}

if (globalThis.Document !== undefined && !('fonts' in globalThis.Document.prototype)) {
  globalThis.Document.prototype.fonts = Object.assign(new EventTarget(), {
    ready: Promise.resolve(),
  });
}

class StillResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = StillResizeObserver;
}

if (globalThis.Element !== undefined && globalThis.Element.prototype.scrollIntoView === undefined) {
  globalThis.Element.prototype.scrollIntoView = () => {};
}
