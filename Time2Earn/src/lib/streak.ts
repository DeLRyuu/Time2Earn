export const STREAK_RECOVERY_COST = 5;
export const STREAK_RECOVERY_MAX_PER_MONTH = 3;

export function getLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateString(date: Date = new Date()): string {
  const prev = new Date(date);
  prev.setDate(prev.getDate() - 1);
  return getLocalDateString(prev);
}

export function getLocalMonthString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

/**
 * Maps JS Date.getDay() (0=Sun..6=Sat) to Monday-first index (0=Mon..6=Sun).
 */
export function getMondayWeekIndex(date: Date = new Date()): number {
  return (date.getDay() + 6) % 7;
}

export interface StreakEvaluationInput {
  streak?: number;
  lastLoginDate?: string;
  recoverableStreak?: number;
  streakRecoveryCharges?: number;
  streakRecoveryMonth?: string;
}

export interface StreakEvaluationResult {
  streak: number;
  lastLoginDate: string;
  recoverableStreak: number;
  streakRecoveryCharges: number;
  streakRecoveryMonth: string;
  changed: boolean;
}

/**
 * Evaluates daily login streak:
 * - Same day: keep current streak
 * - Yesterday: increment streak + 1
 * - Missed >= 1 day: reset streak to 0 and store recoverableStreak (if previous > 0)
 * - First login (no lastLoginDate & streak 0): start at 1
 * - Monthly reset: 3 recovery charges per month
 */
export function evaluateDailyLoginStreak(
  input: StreakEvaluationInput,
  now: Date = new Date()
): StreakEvaluationResult {
  const today = getLocalDateString(now);
  const yesterday = getYesterdayDateString(now);
  const currentMonth = getLocalMonthString(now);

  const prevStreak = Number(input.streak ?? 0);
  const prevDate = input.lastLoginDate || '';
  let recoverableStreak = Number(input.recoverableStreak ?? 0);
  const charges =
    input.streakRecoveryMonth === currentMonth
      ? Number(input.streakRecoveryCharges ?? STREAK_RECOVERY_MAX_PER_MONTH)
      : STREAK_RECOVERY_MAX_PER_MONTH;

  let nextStreak = prevStreak;

  if (prevDate === today) {
    // Already logged in today
    if (nextStreak === 0 && recoverableStreak === 0) {
      nextStreak = 1;
    }
  } else if (prevDate === yesterday) {
    nextStreak = prevStreak + 1;
    recoverableStreak = 0;
  } else if (prevDate && prevDate < yesterday) {
    // Failed to login during the next day -> reset to 0, save recoverable streak
    if (prevStreak > 0) {
      recoverableStreak = prevStreak;
    }
    nextStreak = 0;
  } else {
    // First tracked daily login
    nextStreak = prevStreak > 0 ? prevStreak : 1;
  }

  const changed =
    nextStreak !== prevStreak ||
    prevDate !== today ||
    recoverableStreak !== Number(input.recoverableStreak ?? 0) ||
    charges !== Number(input.streakRecoveryCharges ?? STREAK_RECOVERY_MAX_PER_MONTH) ||
    input.streakRecoveryMonth !== currentMonth;

  return {
    streak: nextStreak,
    lastLoginDate: today,
    recoverableStreak,
    streakRecoveryCharges: charges,
    streakRecoveryMonth: currentMonth,
    changed,
  };
}
