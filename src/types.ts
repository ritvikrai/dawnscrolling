export type InfoCard = {
  kind: 'info';
  id: string;
  headline: string;
  body: string;
};

export type QuizCard = {
  kind: 'quiz';
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  rationale: string;
};

export type OrderCard = {
  kind: 'order';
  id: string;
  title: string;
  /** Correct order, first → last */
  steps: string[];
};

export type FeedCard = InfoCard | QuizCard | OrderCard;

export type AttemptRecord = {
  correct: boolean;
  attempts: number;
  lastAt: number;
};

export type ExperimentalFeatures = {
  streakPill: boolean;
  resumeScroll: boolean;
  outcomeHaptics: boolean;
  delayedReview: boolean;
};

export const defaultExperimentalFeatures = (): ExperimentalFeatures => ({
  streakPill: false,
  resumeScroll: false,
  outcomeHaptics: false,
  delayedReview: false,
});

export type TeachingConfig = {
  /** Which tracks/cards are allowed to appear in the feed. */
  enabledTrackIds: string[];
  /** Keep going past the “end” by repeating the feed. */
  circularLoop: boolean;
  /**
   * How many copies of the feed to preload in a single session.
   * The app may append more copies as you scroll.
   */
  loopMultiplier: number;
};

export const defaultTeachingConfig = (): TeachingConfig => ({
  enabledTrackIds: ['ravioli'],
  circularLoop: true,
  loopMultiplier: 4,
});

export type ProgressState = {
  byItemId: Record<string, AttemptRecord>;
  /** Ids of quiz/order items mastered (correct on first try after cooldown) */
  masteredIds: string[];
  /** Simple streak: days with at least one correct tap */
  lastActiveDay: string;
  streakDays: number;
  /** Opt-in labs: streak UI, resume position, haptics, delayed review ordering */
  experimentalFeatures?: ExperimentalFeatures;
  /** What the app teaches, and how it loops during your session */
  teachingConfig?: TeachingConfig;
  /** Last paged index in the current feed (used when resumeScroll is on) */
  lastScrollIndex?: number;
  /** Assessment id → next review due (epoch ms); used when delayedReview is on */
  scheduledReview?: Record<string, number>;
};
