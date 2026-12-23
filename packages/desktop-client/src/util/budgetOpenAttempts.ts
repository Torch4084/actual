// Opening a budget that is too large for the device can take the whole app
// down before it can show an error: the web view is killed, and the app comes
// back on the same budget, over and over. The attempts are kept in local
// storage, which survives that reload, so the startup open can give up after
// a few tries and show the list of budgets instead.

const STORAGE_KEY = 'actual:budget-open-attempts';

// Attempts closer together than this are one run. A crash loop retries within
// seconds, while opening the app again later starts over.
export const ATTEMPT_WINDOW_MS = 10 * 60 * 1000;
// Tries the startup open gets before it gives up
export const MAX_ATTEMPTS = 3;

type OpenAttempts = {
  budgetId: string;
  count: number;
  lastAt: number;
};

function read(): OpenAttempts | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored == null) {
      return null;
    }
    const parsed: unknown = JSON.parse(stored);
    if (
      parsed == null ||
      typeof parsed !== 'object' ||
      !('budgetId' in parsed) ||
      typeof parsed.budgetId !== 'string' ||
      !('count' in parsed) ||
      typeof parsed.count !== 'number' ||
      !('lastAt' in parsed) ||
      typeof parsed.lastAt !== 'number'
    ) {
      return null;
    }
    return {
      budgetId: parsed.budgetId,
      count: parsed.count,
      lastAt: parsed.lastAt,
    };
  } catch {
    // Unreadable storage or value: start over
    return null;
  }
}

function write(attempts: OpenAttempts | null) {
  try {
    if (attempts == null) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(attempts));
    }
  } catch {
    // Without storage every open is tried, as before
  }
}

// Counts one attempt at opening a budget and says whether it should still be
// tried. Past MAX_ATTEMPTS of the same budget in one run nothing is written,
// so the count stays until the budget opens or the user asks for a retry, and
// the next start gives up straight away instead of crashing again.
export function beginOpeningBudget(
  budgetId: string,
  now = Date.now(),
): { attempts: number; shouldOpen: boolean } {
  const previous = read();
  const attempts =
    previous?.budgetId === budgetId &&
    now - previous.lastAt <= ATTEMPT_WINDOW_MS
      ? previous.count + 1
      : 1;
  if (attempts > MAX_ATTEMPTS) {
    return { attempts, shouldOpen: false };
  }
  write({ budgetId, count: attempts, lastAt: now });
  return { attempts, shouldOpen: true };
}

// Forgets the attempts: the budget opened, or the user chose to try again.
export function clearBudgetOpenAttempts(): void {
  write(null);
}
