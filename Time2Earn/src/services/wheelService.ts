import { doc, getDoc, setDoc, addDoc, collection, updateDoc } from 'firebase/firestore';
import { db, hasValidFirebaseConfig } from '../lib/firebase';
import { DEFAULT_WHEEL_PRIZES, type WheelPrize } from '../types/wheel';
import type { AuthUser } from '../types/auth';
import {
  STREAK_RECOVERY_COST,
  STREAK_RECOVERY_MAX_PER_MONTH,
  getLocalDateString,
  getLocalMonthString,
} from '../lib/streak';

const LOCAL_WHEEL_KEY = 't2e_wheel_config';

export function getLocalStreakCache(uid: string): Partial<AuthUser> | null {
  try {
    const raw = localStorage.getItem(`t2e_streak_${uid}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveLocalStreakCache(uid: string, patch: Partial<AuthUser>) {
  try {
    const existing = getLocalStreakCache(uid) || {};
    localStorage.setItem(`t2e_streak_${uid}`, JSON.stringify({ ...existing, ...patch }));
  } catch {
    // ignore storage errors
  }
}

export async function fetchWheelConfig(): Promise<WheelPrize[]> {
  if (hasValidFirebaseConfig) {
    try {
      const snap = await getDoc(doc(db, 'config', 'wheel'));
      if (snap.exists()) {
        const data = snap.data();
        if (Array.isArray(data.prizes) && data.prizes.length > 0) {
          return data.prizes as WheelPrize[];
        }
      }
    } catch (err) {
      console.warn('Could not load wheel config from Firestore:', err);
    }
  }

  try {
    const raw = localStorage.getItem(LOCAL_WHEEL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // fallback
  }

  return DEFAULT_WHEEL_PRIZES;
}

export async function saveWheelConfig(prizes: WheelPrize[], adminUser: AuthUser): Promise<void> {
  if (adminUser.role !== 'admin') {
    throw new Error('Unauthorized: Only administrators can update wheel prizes.');
  }

  localStorage.setItem(LOCAL_WHEEL_KEY, JSON.stringify(prizes));

  if (hasValidFirebaseConfig) {
    const nowIso = new Date().toISOString();
    await setDoc(doc(db, 'config', 'wheel'), {
      prizes,
      updatedAt: nowIso,
      updatedBy: adminUser.uid,
    });
  }
}

export function pickWeightedWheelPrize(prizes: WheelPrize[]): WheelPrize | null {
  const active = prizes.filter((p) => p.isActive && p.chancePercent > 0);
  if (active.length === 0) return null;

  const totalWeight = active.reduce((sum, p) => sum + Number(p.chancePercent || 0), 0);
  if (totalWeight <= 0) return active[0];

  let roll = Math.random() * totalWeight;
  for (const prize of active) {
    roll -= Number(prize.chancePercent || 0);
    if (roll <= 0) return prize;
  }
  return active[active.length - 1];
}

export function hasSpunToday(user: AuthUser): boolean {
  const today = getLocalDateString();
  const cached = getLocalStreakCache(user.uid);
  const lastSpin = cached?.lastSpinDate || user.lastSpinDate || '';
  return lastSpin === today;
}

export async function claimDailySpinPrize(
  user: AuthUser,
  prize: WheelPrize
): Promise<{ newCredits: number; lastSpinDate: string }> {
  const today = getLocalDateString();
  const nowIso = new Date().toISOString();
  const bonusCredits = prize.type === 'tokens' && prize.value > 0 ? Number(prize.value) : 0;
  const newCredits = Number(user.credits ?? 0) + bonusCredits;

  saveLocalStreakCache(user.uid, {
    lastSpinDate: today,
    credits: newCredits,
  });

  if (hasValidFirebaseConfig) {
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        lastSpinDate: today,
        ...(bonusCredits > 0 ? { credits: newCredits } : {}),
      });
    } catch {
      // Firestore rules may protect credits from direct client writes; handled cleanly
    }

    if (prize.type === 'playtime' || prize.type === 'reward') {
      try {
        await addDoc(collection(db, 'redemption_requests'), {
          userId: user.uid,
          username: user.username,
          rewardId: prize.id,
          rewardName: `Spin Wheel: ${prize.label}`,
          creditCost: 0,
          cooldownMinutes: 0,
          source: 'wheel',
          status: 'pending',
          requestedAt: nowIso,
          resolvedAt: null,
          rejectNote: '',
        });
      } catch (err) {
        console.warn('Could not create spin prize redemption request:', err);
      }
    }

    try {
      await addDoc(collection(db, 'logs'), {
        action: 'wheel_spin',
        userId: user.uid,
        adminId: '',
        amount: bonusCredits,
        details: `${user.username} spun the daily wheel and won: ${prize.label}`,
        createdAt: nowIso,
      });
    } catch {
      // non-fatal
    }
  }

  return { newCredits, lastSpinDate: today };
}

export async function recoverUserStreak(user: AuthUser): Promise<{
  streak: number;
  credits: number;
  streakRecoveryCharges: number;
  lastLoginDate: string;
}> {
  const today = getLocalDateString();
  const currentMonth = getLocalMonthString();
  const recoverable = Number(user.recoverableStreak ?? 0);
  const charges =
    user.streakRecoveryMonth === currentMonth
      ? Number(user.streakRecoveryCharges ?? STREAK_RECOVERY_MAX_PER_MONTH)
      : STREAK_RECOVERY_MAX_PER_MONTH;

  if (recoverable <= 0) {
    throw new Error('No lost streak to recover.');
  }
  if (charges <= 0) {
    throw new Error('You have used all 3 streak recoveries for this month.');
  }
  if (user.credits < STREAK_RECOVERY_COST) {
    throw new Error(`You need ${STREAK_RECOVERY_COST} tokens to recover your streak.`);
  }

  const nextStreak = recoverable + 1;
  const nextCredits = user.credits - STREAK_RECOVERY_COST;
  const nextCharges = charges - 1;

  saveLocalStreakCache(user.uid, {
    streak: nextStreak,
    recoverableStreak: 0,
    credits: nextCredits,
    streakRecoveryCharges: nextCharges,
    streakRecoveryMonth: currentMonth,
    lastLoginDate: today,
  });

  if (hasValidFirebaseConfig) {
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        streak: nextStreak,
        recoverableStreak: 0,
        credits: nextCredits,
        streakRecoveryCharges: nextCharges,
        streakRecoveryMonth: currentMonth,
        lastLoginDate: today,
      });
    } catch {
      // Firestore rules may protect streak/credits from direct client writes
    }
  }

  return {
    streak: nextStreak,
    credits: nextCredits,
    streakRecoveryCharges: nextCharges,
    lastLoginDate: today,
  };
}
