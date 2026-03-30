import AsyncStorage from '@react-native-async-storage/async-storage';
import { defaultExperimentalFeatures, defaultTeachingConfig, type ProgressState } from '../types';

const KEY = '@doomscroll_learn_progress_v1';

const MS_PER_DAY = 86400000;

export function defaultProgressState(): ProgressState {
  return {
  byItemId: {},
  masteredIds: [],
  lastActiveDay: '',
  streakDays: 0,
  experimentalFeatures: defaultExperimentalFeatures(),
  scheduledReview: {},
  teachingConfig: defaultTeachingConfig(),
  };
}

function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export async function loadProgress(): Promise<ProgressState> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return defaultProgressState();
    const parsed = JSON.parse(raw) as ProgressState;
    return {
      ...defaultProgressState(),
      ...parsed,
      byItemId: parsed.byItemId ?? {},
      masteredIds: parsed.masteredIds ?? [],
      experimentalFeatures: {
        ...defaultExperimentalFeatures(),
        ...parsed.experimentalFeatures,
      },
      scheduledReview: parsed.scheduledReview ?? {},
      teachingConfig: {
        ...defaultTeachingConfig(),
        ...(parsed.teachingConfig ?? {}),
      },
    };
  } catch {
    return defaultProgressState();
  }
}

export async function saveProgress(state: ProgressState): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(state));
}

/** Record outcome; update streak; mark mastery if quiz/order first-try correct */
export function recordAttempt(
  prev: ProgressState,
  itemId: string,
  correct: boolean,
  isAssessment: boolean,
): ProgressState {
  const now = Date.now();
  const today = dayKey(new Date());
  const prior = prev.byItemId[itemId];
  const attempts = (prior?.attempts ?? 0) + 1;

  let streakDays = prev.streakDays;
  if (correct) {
    if (prev.lastActiveDay === today) {
      // same day, keep streak count
    } else if (prev.lastActiveDay) {
      const prevDay = new Date(prev.lastActiveDay + 'T12:00:00Z');
      const diff = (new Date(today + 'T12:00:00Z').getTime() - prevDay.getTime()) / 86400000;
      if (diff === 1) streakDays = prev.streakDays + 1;
      else if (diff > 1) streakDays = 1;
    } else {
      streakDays = 1;
    }
  }

  const scheduledReview = { ...prev.scheduledReview };
  if (isAssessment) {
    if (correct && attempts === 1) {
      scheduledReview[itemId] = now + 7 * MS_PER_DAY;
    } else {
      scheduledReview[itemId] = now + 1 * MS_PER_DAY;
    }
  }

  const next: ProgressState = {
    ...prev,
    lastActiveDay: correct ? today : prev.lastActiveDay,
    streakDays: correct ? streakDays : prev.streakDays,
    byItemId: {
      ...prev.byItemId,
      [itemId]: {
        correct: prior?.correct || correct,
        attempts,
        lastAt: now,
      },
    },
    masteredIds: [...prev.masteredIds],
    scheduledReview,
  };

  if (isAssessment && correct && attempts === 1 && !next.masteredIds.includes(itemId)) {
    next.masteredIds.push(itemId);
  }
  // If they eventually get it right but not first try, do not add to mastered — encourages re-feed

  return next;
}
