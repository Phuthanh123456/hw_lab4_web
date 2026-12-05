import { useCallback, useEffect, useState } from 'react';

function parseDeadlineEpochMs(deadline) {
  if (deadline === null || deadline === undefined || deadline === '') return null;
  const epochMs = deadline instanceof Date ? deadline.getTime() : new Date(deadline).getTime();
  return Number.isFinite(epochMs) ? epochMs : null;
}

export function useAppealSlaTimer(deadline) {
  const deadlineEpochMs = parseDeadlineEpochMs(deadline);
  const [, setRenderRevision] = useState(0);
  const requestRecalculation = useCallback(() => {
    setRenderRevision((revision) => revision + 1);
  }, []);

  useEffect(() => {
    if (deadlineEpochMs === null) return undefined;

    const intervalID = window.setInterval(requestRecalculation, 1000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') requestRecalculation();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearInterval(intervalID);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [deadlineEpochMs, requestRecalculation]);

  const remainingMs = deadlineEpochMs === null
    ? null
    : Math.max(0, deadlineEpochMs - Date.now());

  return {
    deadlineEpochMs,
    remainingMs,
    isActive: remainingMs !== null && remainingMs > 0,
    isExpired: remainingMs === 0,
  };
}
