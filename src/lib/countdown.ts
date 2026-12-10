/**
 * Computes a formatted HH:MM:SS countdown until the next local midnight,
 * plus whether the local date has rolled over past `referenceDateKey`.
 */
export interface DailyCountdown {
  countdown: string;
  nextDayReady: boolean;
}

export function getLocalCountdown(referenceDateKey?: string): DailyCountdown {
  const now = new Date();
  if (referenceDateKey) {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const currentKey = `${y}-${m}-${d}`;
    if (currentKey !== referenceDateKey) {
      return { countdown: '00:00:00', nextDayReady: true };
    }
  }

  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
  const diffSec = Math.max(0, Math.floor((tomorrow.getTime() - now.getTime()) / 1000));
  const h = String(Math.floor(diffSec / 3600)).padStart(2, '0');
  const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const s = String(diffSec % 60).padStart(2, '0');
  return {
    countdown: `${h}:${m}:${s}`,
    nextDayReady: false,
  };
}
