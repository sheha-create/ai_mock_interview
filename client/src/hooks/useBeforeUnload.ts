import { useEffect } from 'react';

/**
 * When `enabled` is true, warns the user before they close/refresh the tab
 * (via the browser's native beforeunload dialog) and intercepts the browser
 * back button (popstate) so the app can show its own confirmation dialog.
 *
 * Clean up happens automatically on unmount or when `enabled` changes to false.
 */
export function useBeforeUnload(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;

    function handleBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
      // Modern browsers require returnValue to be set
      e.returnValue = '';
    }

    function handlePopState() {
      // Push a new history entry so the back button doesn't immediately navigate away.
      // The InterviewPage ConfirmDialog will handle the actual navigation decision.
      window.history.pushState(null, '', window.location.href);
    }

    // Push a sentinel entry so popstate fires when back is pressed
    window.history.pushState(null, '', window.location.href);

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [enabled]);
}
