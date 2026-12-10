import { afterEach, describe, expect, it, vi } from 'vitest';
import { isTodayISO, isYesterdayISO, todayISO } from '../src/lib/dates';

afterEach(() => {
  vi.useRealTimers();
});

describe('local ISO day helpers', () => {
  it('keeps a late local evening in the current day instead of shifting to UTC', () => {
    vi.useFakeTimers();
    // Local time, so the test behaves the same in any timezone.
    vi.setSystemTime(new Date(2026, 11, 10, 23, 30));

    expect(todayISO()).toBe('2026-12-10');
    expect(isTodayISO('2026-12-10')).toBe(true);
    expect(isYesterdayISO('2026-12-10')).toBe(false);
    expect(isYesterdayISO('2026-12-09')).toBe(true);
  });
});
