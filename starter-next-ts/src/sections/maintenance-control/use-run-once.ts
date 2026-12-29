import type { McToastMessage } from './toast-message';

import { useRef, useState } from 'react';

import { toastError } from './toast-message';

// ----------------------------------------------------------------------

/**
 * Runs the actions behind a page's buttons one at a time: a second click does nothing until
 * the first one is done. An action that throws, as every API call does when the connection
 * is lost, ends in an error toast and never leaves its button stuck.
 */
export function useRunOnce(setToast: (message: McToastMessage) => void) {
  /** The name of the action that is running; its buttons should be disabled meanwhile. */
  const [running, setRunning] = useState<string | null>(null);
  // State only updates on the next render; this stops a second click before then.
  const runningRef = useRef(false);

  /** `failText` replaces the message of the error, for when that one would mislead. */
  const runOnce = async (name: string, action: () => Promise<void>, failText?: string) => {
    if (runningRef.current) return;
    runningRef.current = true;
    setRunning(name);
    try {
      await action();
    } catch (error) {
      const text = error instanceof Error ? error.message : 'เกิดข้อผิดพลาด กรุณาลองใหม่';
      setToast(toastError(failText ?? text));
    } finally {
      runningRef.current = false;
      setRunning(null);
    }
  };

  return { running, runOnce };
}
