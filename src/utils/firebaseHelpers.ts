export function isFirestoreUnavailableError(error: unknown): boolean {
  if (!error) return false;

  const maybeObj = error as { code?: unknown; message?: unknown };
  const code = typeof maybeObj.code === 'string' ? maybeObj.code.toLowerCase() : '';
  if (code === 'unavailable' || code === 'failed-precondition') {
    if (code === 'unavailable') return true;
  }

  const msg = (
    error instanceof Error
      ? error.message
      : typeof maybeObj.message === 'string'
        ? maybeObj.message
        : String(error)
  ).toLowerCase();

  return (
    msg.includes('client is offline') ||
    msg.includes('could not reach cloud firestore backend') ||
    msg.includes('the operation could not be completed') ||
    msg.includes('code=unavailable') ||
    msg.includes('unavailable') ||
    msg.includes('network error') ||
    msg.includes('failed to fetch')
  );
}

export function isPermissionDeniedError(error: unknown): boolean {
  if (!error) return false;
  const maybeObj = error as { code?: unknown; message?: unknown };
  const code = typeof maybeObj.code === 'string' ? maybeObj.code.toLowerCase() : '';
  if (code === 'permission-denied') return true;

  const msg = (
    error instanceof Error
      ? error.message
      : typeof maybeObj.message === 'string'
        ? maybeObj.message
        : String(error)
  ).toLowerCase();

  return (
    msg.includes('permission-denied') ||
    msg.includes('missing or insufficient permissions')
  );
}

export function shouldRunConnectionCheck(isNavigatorOnline?: boolean): boolean {
  return isNavigatorOnline !== false;
}

export function buildRetryDelayMs(attempt: number): number {
  const safeAttempt = Math.max(0, Math.floor(attempt));
  return Math.min(15000, 1500 * Math.pow(2, safeAttempt));
}
