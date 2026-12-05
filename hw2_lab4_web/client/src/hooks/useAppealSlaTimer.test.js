import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAppealSlaTimer } from './useAppealSlaTimer.js';

const startTime = new Date('2026-12-05T12:00:00.000Z').getTime();

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('useAppealSlaTimer', () => {
  it('calculates remaining time from the absolute deadline and current clock', () => {
    vi.useFakeTimers();
    vi.setSystemTime(startTime);
    const { result } = renderHook(() => useAppealSlaTimer(startTime + 10_000));
    expect(result.current.remainingMs).toBe(10_000);

    act(() => {
      vi.setSystemTime(startTime + 4_000);
      vi.advanceTimersByTime(1_000);
    });
    expect(result.current.remainingMs).toBe(5_000);
  });

  it('recalculates immediately when a hidden tab becomes visible after time jumps', () => {
    vi.useFakeTimers();
    vi.setSystemTime(startTime);
    const visibility = vi.spyOn(document, 'visibilityState', 'get');
    visibility.mockReturnValue('hidden');
    const { result } = renderHook(() => useAppealSlaTimer(startTime + 60_000));

    act(() => vi.setSystemTime(startTime + 35_000));
    expect(result.current.remainingMs).toBe(60_000);

    visibility.mockReturnValue('visible');
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(result.current.remainingMs).toBe(25_000);
  });

  it('uses a changed deadline immediately and clears the previous interval/listener', () => {
    vi.useFakeTimers();
    vi.setSystemTime(startTime);
    const addListener = vi.spyOn(document, 'addEventListener');
    const removeListener = vi.spyOn(document, 'removeEventListener');
    const { result, rerender, unmount } = renderHook(
      ({ deadline }) => useAppealSlaTimer(deadline),
      { initialProps: { deadline: startTime + 10_000 } },
    );
    expect(vi.getTimerCount()).toBe(1);

    act(() => vi.setSystemTime(startTime + 2_000));
    rerender({ deadline: startTime + 5_000 });
    expect(result.current.remainingMs).toBe(3_000);
    expect(vi.getTimerCount()).toBe(1);

    unmount();
    expect(vi.getTimerCount()).toBe(0);
    const addedVisibilityHandler = addListener.mock.calls.find(([type]) => type === 'visibilitychange')?.[1];
    expect(addedVisibilityHandler).toBeTruthy();
    expect(removeListener.mock.calls.some(([type, handler]) => type === 'visibilitychange' && handler === addedVisibilityHandler)).toBe(true);
  });

  it('clamps the remaining time to zero and reports expiration', () => {
    vi.useFakeTimers();
    const deadline = startTime + 1_000;
    vi.setSystemTime(deadline);
    const { result } = renderHook(() => useAppealSlaTimer(deadline));

    expect(result.current.remainingMs).toBe(0);
    expect(result.current.isExpired).toBe(true);
    expect(result.current.isActive).toBe(false);
  });
});
