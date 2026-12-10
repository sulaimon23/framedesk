import '@testing-library/jest-dom/vitest';
import { toast } from 'sonner';
import { resetPublishAttempts } from '@/features/content/publishAttempts';

// jsdom gaps that Radix, Sonner and motion touch at runtime.
if (!window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

if (!('ResizeObserver' in window)) {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  (window as unknown as { ResizeObserver: unknown }).ResizeObserver = ResizeObserverStub;
}

// Radix Select uses pointer capture and scrollIntoView.
if (!Element.prototype.hasPointerCapture) {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.setPointerCapture = () => undefined;
}
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => undefined;
}

// Sonner keeps toasts in a module-level store and replays active ones to every new
// <Toaster>. Dismiss them so one test's toasts never leak into the next.
afterEach(() => {
  toast.dismiss();
  // Unknown publish outcomes are persisted per tab (sessionStorage + memory).
  resetPublishAttempts();
});
