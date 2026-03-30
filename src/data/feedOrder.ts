import type { FeedCard, ProgressState } from '../types';

/** When delayed review is on, assessments with nextReviewAt <= now float to the top (soonest due first). */
export function orderFeedForDelayedReview(
  feed: FeedCard[],
  progress: ProgressState,
): FeedCard[] {
  if (!progress.experimentalFeatures?.delayedReview) return feed;

  const now = Date.now();
  const scheduled = progress.scheduledReview ?? {};

  const isAssessment = (c: FeedCard) => c.kind === 'quiz' || c.kind === 'order';
  const due = feed.filter(
    (c) => isAssessment(c) && scheduled[c.id] != null && scheduled[c.id]! <= now,
  );
  const dueSorted = [...due].sort((a, b) => (scheduled[a.id] ?? 0) - (scheduled[b.id] ?? 0));
  const dueIds = new Set(dueSorted.map((c) => c.id));
  const rest = feed.filter((c) => !dueIds.has(c.id));
  return [...dueSorted, ...rest];
}

export function countDueAssessments(feed: FeedCard[], progress: ProgressState): number {
  if (!progress.experimentalFeatures?.delayedReview) return 0;
  const now = Date.now();
  const scheduled = progress.scheduledReview ?? {};
  return feed.filter(
    (c) =>
      (c.kind === 'quiz' || c.kind === 'order') &&
      scheduled[c.id] != null &&
      scheduled[c.id]! <= now,
  ).length;
}
