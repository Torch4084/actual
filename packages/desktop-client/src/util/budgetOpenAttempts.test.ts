import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ATTEMPT_WINDOW_MS,
  beginOpeningBudget,
  clearBudgetOpenAttempts,
  MAX_ATTEMPTS,
} from './budgetOpenAttempts';

const BUDGET = 'budget-a';
const OTHER_BUDGET = 'budget-b';

function useUpTheAttempts(budgetId: string, startAt = 1000): number {
  let now = startAt;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    expect(beginOpeningBudget(budgetId, now)).toEqual({
      attempts: attempt,
      shouldOpen: true,
    });
    now += 1000;
  }
  return now;
}

describe('budget open attempts', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('opens the budget until the attempts run out', () => {
    const now = useUpTheAttempts(BUDGET);
    expect(beginOpeningBudget(BUDGET, now)).toEqual({
      attempts: MAX_ATTEMPTS + 1,
      shouldOpen: false,
    });
  });

  it('keeps giving up until something clears it', () => {
    const now = useUpTheAttempts(BUDGET);
    expect(beginOpeningBudget(BUDGET, now).shouldOpen).toBe(false);
    expect(beginOpeningBudget(BUDGET, now + 1000).shouldOpen).toBe(false);
  });

  it('starts over when another budget is opened', () => {
    useUpTheAttempts(BUDGET);
    expect(beginOpeningBudget(OTHER_BUDGET, 1000)).toEqual({
      attempts: 1,
      shouldOpen: true,
    });
    // The record now belongs to the other budget
    expect(beginOpeningBudget(OTHER_BUDGET, 2000)).toEqual({
      attempts: 2,
      shouldOpen: true,
    });
  });

  it('starts over once the attempts are old', () => {
    const now = useUpTheAttempts(BUDGET);
    expect(beginOpeningBudget(BUDGET, now + ATTEMPT_WINDOW_MS + 1)).toEqual({
      attempts: 1,
      shouldOpen: true,
    });
  });

  it('does not push the window forward when it gives up', () => {
    const lastTryAt = useUpTheAttempts(BUDGET) - 1000;
    // Giving up writes nothing, so the window still ends at the last try
    expect(beginOpeningBudget(BUDGET, lastTryAt + 1000).shouldOpen).toBe(false);
    expect(
      beginOpeningBudget(BUDGET, lastTryAt + ATTEMPT_WINDOW_MS).shouldOpen,
    ).toBe(false);
    expect(
      beginOpeningBudget(BUDGET, lastTryAt + ATTEMPT_WINDOW_MS + 1).shouldOpen,
    ).toBe(true);
  });

  it('starts over when cleared', () => {
    useUpTheAttempts(BUDGET);
    clearBudgetOpenAttempts();
    expect(beginOpeningBudget(BUDGET, 1000)).toEqual({
      attempts: 1,
      shouldOpen: true,
    });
  });

  it('ignores a stored value it does not understand', () => {
    localStorage.setItem('actual:budget-open-attempts', 'not json');
    expect(beginOpeningBudget(BUDGET, 1000)).toEqual({
      attempts: 1,
      shouldOpen: true,
    });
  });

  it('does not throw when storage is unavailable', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
      removeItem: () => {
        throw new Error('denied');
      },
    });
    expect(beginOpeningBudget(BUDGET)).toEqual({
      attempts: 1,
      shouldOpen: true,
    });
    expect(() => clearBudgetOpenAttempts()).not.toThrow();
  });
});
